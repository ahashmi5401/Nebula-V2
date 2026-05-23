#pragma once
#include <string>
#include <chrono>
#include <fstream>
#include <vector>
#include <ghc/filesystem.hpp>
#include "services/compiler.hpp"
#include "utils/helpers.hpp"
#include "services/filesystem_service.hpp"

namespace fs = ghc::filesystem;

// Inject setvbuf calls so cout flushes immediately through Windows pipes
static std::string injectUnbuffering(const std::string& code) {
    size_t mainPos = code.find("int main");
    if (mainPos == std::string::npos) return code;
    size_t bracePos = code.find('{', mainPos);
    if (bracePos == std::string::npos) return code;
    std::string result = code;
    result.insert(bracePos + 1,
        "\n    setvbuf(stdout, NULL, _IONBF, 0);"
        "\n    setvbuf(stderr, NULL, _IONBF, 0);"
        "\n    setvbuf(stdin,  NULL, _IONBF, 0);\n");
    return result;
}

class SandboxRunner {
public:
    struct ExecutionResult {
        bool success;
        std::string status;
        std::string output;
        std::string error;
        int exitCode;
        double executionTime;
    };

    SandboxRunner(const fs::path& baseWorkspace) : baseWorkspace_(baseWorkspace) {
        std::error_code ec;
        fs::create_directories(baseWorkspace_, ec);
    }

    ExecutionResult runCpp(const std::string& code) {
        std::string runId = generateRobustId();
        fs::path runDir = baseWorkspace_ / runId;
        fs::create_directories(runDir);

        fs::path sourcePath = runDir / "main.cpp";
        fs::path binaryPath = runDir / ("main" + EXE_EXT);
        
        {
            std::ofstream ofs(sourcePath);
            ofs << injectUnbuffering(code);
        }
        ExecutionResult result;
        result.success = false;

        // Stage 1: Compile (30s timeout for compilation)
        int compileStatus = 0;
        std::string compileCmd = LOCKED_COMPILER_PATH + " " + LOCKED_COMPILE_FLAGS + " "
                               + quote(sourcePath.string()) + " -o " + quote(binaryPath.string()) + " 2>&1";

        auto cStart = std::chrono::steady_clock::now();
        std::string compileOutput = runCommand(compileCmd, compileStatus, 30);
        auto cEnd = std::chrono::steady_clock::now();

        if (compileStatus != 0) {
            if (compileStatus == 124) {
                result.error = "Compilation timed out after 30 seconds";
            } else {
                result.error = "Compile error: " + compileOutput;
            }
            std::error_code ec;
            fs::remove_all(runDir, ec);
            return result;
        }

        // Stage 2: Execute with 3s timeout
        std::string runCmd;
#ifndef _WIN32
        // On Linux, we still use prlimit for memory/file isolation, runCommandStreaming adds timeout wrapper
        runCmd = "prlimit --as=536870912 --nproc=1 --fsize=10485760 ";
#endif
        runCmd += quote(binaryPath.string()) + " 2>&1";

        int runStatus = 0;
        auto start = std::chrono::steady_clock::now();
        std::string runOutput = runCommand(runCmd, runStatus, 3);
        auto end = std::chrono::steady_clock::now();

        result.exitCode = runStatus;
        result.output = runOutput;
        result.executionTime = std::chrono::duration<double>(end - start).count();
        result.success = (result.exitCode == 0);
        result.status = result.success ? "success" : (result.exitCode == 124 ? "timeout" : "failed");

        if (result.exitCode != 0) {
            if (result.exitCode == 124) {
                result.error = "Execution timed out after 3 seconds";
            } else {
                result.error = "Runtime Error (Exit Code: " + std::to_string(result.exitCode) + ")";
            }
        }

        // Cleanup
        std::error_code ec;
        fs::remove_all(runDir, ec);
        return result;
    }

    void runCppStreaming(const std::string& code, std::function<void(const std::string& type, const std::string& data)> onEvent, std::function<void(HANDLE)> onStarted = nullptr) {
        std::string runId = generateRobustId();
        fs::path runDir = baseWorkspace_ / runId;
        fs::create_directories(runDir);

        fs::path sourcePath = runDir / "main.cpp";
        fs::path binaryPath = runDir / ("main" + EXE_EXT);
        
        {
            std::ofstream ofs(sourcePath);
            ofs << injectUnbuffering(code);
        }

        // Stage 1: Compile (30s)
        std::string compileCmd = LOCKED_COMPILER_PATH + " " + LOCKED_COMPILE_FLAGS + " "
                               + quote(sourcePath.string()) + " -o " + quote(binaryPath.string()) + " 2>&1";

        int compileStatus = runCommandStreaming(compileCmd, [&](const std::string& output) {
            onEvent("log", output);
        }, 30);

        if (compileStatus != 0) {
            if (compileStatus == 124) {
                onEvent("log", "Compilation timed out after 30 seconds");
                onEvent("done", "timeout");
            } else {
                onEvent("done", "error: compilation failed");
            }
            std::error_code ec;
            fs::remove_all(runDir, ec);
            return;
        }

        onEvent("log", "Executing...");

        // Stage 2: Execute (30s for interactive sessions)
        std::string runCmd;
#ifndef _WIN32
        runCmd = "prlimit --as=536870912 --nproc=1 --fsize=10485760 ";
#endif
        runCmd += quote(binaryPath.string()) + " 2>&1";

        int runStatus = runCommandStreaming(runCmd, [&](const std::string& output) {
            onEvent("output", output);
        }, 30, onStarted);

        if (runStatus == 124) {
            onEvent("log", "Execution timed out after 30 seconds");
            onEvent("done", "timeout");
        } else {
            onEvent("done", runStatus == 0 ? "success" : "failed");
        }

        // Cleanup
        std::error_code ec;
        fs::remove_all(runDir, ec);
    }

private:
    fs::path baseWorkspace_;
};

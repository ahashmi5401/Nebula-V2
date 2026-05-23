#pragma once
#include "utils/security.hpp"
#include "services/compiler.hpp"
#include <ghc/filesystem.hpp>
#include <string>
#include <functional>

namespace fs = ghc::filesystem;

class RunService {
public:
    static void runProjectStreaming(const std::string& projectName, std::function<void(const std::string& type, const std::string& data)> onEvent, std::function<void(HANDLE)> onStarted = nullptr) {
        fs::path projectPath = Security::resolveAndValidatePath(projectName);
        fs::path binaryPath = projectPath / "build" / ("app" + EXE_EXT);

        if (!fs::exists(binaryPath)) {
            onEvent("log", "Error: Binary not found. Build the project first.");
            onEvent("done", "failed");
            return;
        }

        onEvent("log", "Executing project...");

        std::string runCmd;
#ifndef _WIN32
        runCmd = "prlimit --as=536870912 --nproc=1 --fsize=10485760 ";
#endif
        runCmd += quote(binaryPath.string()) + " 2>&1";

        int runStatus = runCommandStreaming(runCmd, [&](const std::string& output) {
            onEvent("output", output);
        }, 60, onStarted); // 60s for interactive project runs

        if (runStatus == 124) {
            onEvent("log", "Execution timed out after 60 seconds");
            onEvent("done", "timeout");
        } else {
            onEvent("done", runStatus == 0 ? "success" : "failed");
        }
    }
};

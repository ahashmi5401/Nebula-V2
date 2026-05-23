#pragma once
#include "crow.h"
#include <chrono>
#include <fstream>
#include <vector>
#include <ghc/filesystem.hpp>
#include "services/compiler.hpp"
#include "services/filesystem_service.hpp"
#include "utils/helpers.hpp"

namespace fs = ghc::filesystem;

template<typename App>
void registerCompileRoutes(App& app, const fs::path& baseWorkDir) {

    CROW_ROUTE(app, "/api/compile").methods("POST"_method, "OPTIONS"_method)
    ([&baseWorkDir](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) { return crow::response(200); }
        
        try {
            auto body = crow::json::load(req.body);
            if (!body) {
                return crow::response(400, "{\"error\":\"Invalid JSON payload\"}");
            }

            std::string requestId = generateRobustId();
            fs::path requestDir = baseWorkDir / requestId;
            fs::create_directories(requestDir);

            std::string stdinData;
            try {
                stdinData = body.has("input") ? std::string(body["input"].s()) : "";
            } catch (...) {}

            std::vector<crow::json::wvalue> resultsArr;

            if (body.has("files")) {
                std::string cppFiles = "";
                std::vector<std::string> fileNames;

                for (const auto& entry : body["files"]) {
                    std::string filename, code;
                    try {
                        filename = sanitizeFilename(
                            entry.has("filename") ? std::string(entry["filename"].s()) : "main.cpp"
                        );
                        code = entry.has("code") ? std::string(entry["code"].s()) : "";
                    } catch (...) { continue; }

                    fs::path sourcePath = requestDir / filename;
                    fs::create_directories(sourcePath.parent_path());
                    { std::ofstream ofs(sourcePath); ofs << code; }
                    
                    std::string ext = sourcePath.extension().string();
                    for(auto &c : ext) c = tolower(c);

                    if (ext == ".cpp" || ext == ".c" || ext == ".cc" || ext == ".cxx") {
                        cppFiles += " " + quote(filename);
                    }
                    fileNames.push_back(filename);
                }

                if (!cppFiles.empty()) {
                    crow::json::wvalue r;
                    r["filename"] = "Project Binary";
                    
                    fs::path binaryPath = requestDir / ("app" + EXE_EXT);
                    fs::path stdinPath  = requestDir / "stdin.txt";
                    if (!stdinData.empty()) { std::ofstream ofs(stdinPath); ofs << stdinData; }

                    // Stage 1: Compile all together with explicit console support
                    int compileStatus = 0;
                    // Use both -mconsole and explicit subsystem linker flags to force console mode
                    // We CD into requestDir so that paths like "MyLab/main.cpp" work correctly
                    std::string compileCmd = "cd /d " + quote(requestDir.generic_string()) + " && " +
                                           LOCKED_COMPILER_PATH + " " + LOCKED_COMPILE_FLAGS + " -mconsole -Wl,--subsystem,console "
                                           + cppFiles + " -o " + quote("app" + EXE_EXT) + " 2>&1";

                    auto cStart = std::chrono::steady_clock::now();
                    std::string compileOutput = runCommand(compileCmd, compileStatus, 30);
                    auto cEnd = std::chrono::steady_clock::now();

                    // Detailed Diagnostic Logging
                    std::stringstream debug;
                    debug << "[Nebula Diagnostic]\n";
                    debug << " - Files in project: " << fileNames.size() << "\n";
                    debug << " - Source files (to g++): " << cppFiles << "\n";
                    debug << " - Subsystem: Console\n";
                    debug << "------------------------------------------\n";
                    
                    compileOutput = debug.str() + compileOutput;

                    r["compileOutput"] = compileOutput;
                    r["compileTime"]   = std::chrono::duration<double>(cEnd - cStart).count();

                    if (compileStatus != 0) {
                        r["success"] = false;
                        r["error"]   = "Compilation failed";
                        resultsArr.push_back(std::move(r));
                    } else {
                        // Stage 2: Sandbox execution
                        std::string runCmd = "cd /d " + quote(requestDir.generic_string()) + " && ";
#ifndef _WIN32
                        runCmd += "prlimit --as=536870912 --nproc=1 --fsize=10485760 ";
#endif
                        runCmd += quote("./app" + EXE_EXT);
                        if (!stdinData.empty()) runCmd += " < " + quote("stdin.txt");
                        runCmd += " 2>&1";

                        int runStatus = 0;
                        auto start = std::chrono::steady_clock::now();
                        std::string runOutput = runCommand(runCmd, runStatus, 5); // Increased to 5s
                        auto end = std::chrono::steady_clock::now();

                        r["runOutput"]     = runOutput;
                        r["exitCode"]      = runStatus;
                        r["executionTime"] = std::chrono::duration<double>(end - start).count();
                        r["success"]       = (runStatus == 0);
                        r["status"]        = (runStatus == 0) ? "success" : (runStatus == 124 ? "timeout" : "failed");
                        
                        if (runStatus != 0) {
                             r["error"] = (runStatus == 124) ? "Execution timed out" : "Program exited with non-zero status";
                        }
                        resultsArr.push_back(std::move(r));
                    }
                }
            }

            fs::remove_all(requestDir);

            crow::json::wvalue resBody;
            resBody["requestId"] = requestId;
            resBody["results"]   = std::move(resultsArr);
            return crow::response{resBody};
        } catch (const std::exception& e) {
            return crow::response(500, std::string("{\"error\":\"Internal Server Error: ") + e.what() + "\"}");
        }
    });
}

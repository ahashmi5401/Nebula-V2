#pragma once
#include "utils/security.hpp"
#include "services/compiler.hpp"
#include <ghc/filesystem.hpp>
#include <string>
#include <vector>

namespace fs = ghc::filesystem;

class BuildService {
public:
    static std::string buildProject(const std::string& projectName) {
        fs::path projectPath = Security::resolveAndValidatePath(projectName);
        if (!fs::exists(projectPath)) throw std::runtime_error("Project does not exist");

        fs::path srcPath = projectPath / "src";
        fs::path includePath = projectPath / "include";
        fs::path buildPath = projectPath / "build";
        fs::path outputPath = buildPath / ("app" + EXE_EXT);

        fs::create_directories(buildPath);

        std::string cppFiles = "";
        if (fs::exists(srcPath)) {
            for (auto& p : fs::recursive_directory_iterator(srcPath)) {
                if (p.path().extension() == ".cpp" || p.path().extension() == ".c") {
                    cppFiles += " " + quote(p.path().string());
                }
            }
        }

        if (cppFiles.empty()) {
            throw std::runtime_error("No source files found in src directory");
        }

        std::string includeFlag = fs::exists(includePath) ? "-I" + quote(includePath.string()) : "";
        std::string compileCmd = LOCKED_COMPILER_PATH + " -std=c++17 " + includeFlag + cppFiles + " -mconsole -Wl,--subsystem,console -o " + quote(outputPath.string()) + " 2>&1";

        int compileStatus = 0;
        std::string compileOutput = runCommand(compileCmd, compileStatus, 60);

        if (compileStatus != 0) {
            throw std::runtime_error(compileOutput);
        }

        return "Build successful";
    }

    static void cleanProject(const std::string& projectName) {
        fs::path projectPath = Security::resolveAndValidatePath(projectName);
        fs::path buildPath = projectPath / "build";
        if (fs::exists(buildPath)) {
            fs::remove_all(buildPath);
            fs::create_directories(buildPath);
        }
    }
};

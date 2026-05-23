#pragma once
#include "utils/security.hpp"
#include "services/explorer_service.hpp"
#include <ghc/filesystem.hpp>
#include <fstream>
#include <string>

namespace fs = ghc::filesystem;

class WorkspaceService {
public:
    static void createProject(const std::string& projectName) {
        fs::path projectPath = Security::resolveAndValidatePath(projectName);
        if (fs::exists(projectPath)) throw std::runtime_error("Project already exists");

        // Create directory structure
        fs::create_directories(projectPath / "src");
        fs::create_directories(projectPath / "include");
        fs::create_directories(projectPath / "build");
        fs::create_directories(projectPath / ".vscode");

        // Create src/main.cpp
        std::ofstream mainCpp(projectPath / "src/main.cpp");
        mainCpp << "#include <iostream>\n\nint main() {\n    std::cout << \"Hello Nebula!\" << std::endl;\n    return 0;\n}\n";

        // Create CMakeLists.txt
        std::ofstream cmake(projectPath / "CMakeLists.txt");
        cmake << "cmake_minimum_required(VERSION 3.10)\n"
              << "project(" << projectName << ")\n"
              << "set(CMAKE_CXX_STANDARD 17)\n"
              << "include_directories(include)\n"
              << "file(GLOB_RECURSE SRC_FILES \"src/*.cpp\")\n"
              << "add_executable(${PROJECT_NAME} ${SRC_FILES})\n";

        // Create nebula.json
        std::ofstream nebulaJson(projectPath / "nebula.json");
        nebulaJson << "{\n"
                   << "  \"entry\": \"src/main.cpp\",\n"
                   << "  \"standard\": \"c++17\",\n"
                   << "  \"output\": \"build/app\"\n"
                   << "}\n";
    }
};

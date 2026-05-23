/**
 * Nebula Backend — Stability Patch
 * Replaces risky shell execution with safe temp-file based AST analysis
 */

#include "crow.h"
#include "middleware/cors.hpp"
#include "middleware/auth.hpp"
#include "routes/health.hpp"
#include "routes/compile.hpp"
#include "routes/run.hpp"
#include "routes/ws_run.hpp"
#include "services/execution_service/sandbox/sandbox_runner.hpp"
#include <ghc/filesystem.hpp>
#include <cstdlib>
#include <iostream>
#include <thread>
#include <fstream>
#include "routes/explorer.hpp"
#include "routes/project.hpp"
#include "utils/security.hpp"
#include <map>
#include <mutex>

std::map<crow::websocket::connection*, HANDLE> activeStdinHandles;
std::mutex stdinMutex;

namespace fs = ghc::filesystem;

int main() {
    crow::App<CustomCORS, FirebaseAuthMiddleware> app;

    const fs::path baseWorkDir = fs::temp_directory_path() / "auto_doc_engine";
    const fs::path sandboxWorkspace = baseWorkDir / "workspace" / "runs";
    
    std::error_code ec;
    fs::create_directories(sandboxWorkspace, ec);
    Security::ensureRootExists();

    SandboxRunner sandbox(sandboxWorkspace);

    registerHealthRoutes(app);
    registerCompileRoutes(app, baseWorkDir);
    registerRunRoutes(app, sandbox);
    registerWebSocketRunRoutes(app, sandbox);
    registerExplorerRoutes(app);
    registerProjectRoutes(app);

    // FIXED: Safe AST Analysis Route
    CROW_ROUTE(app, "/api/analyze/memory").methods(crow::HTTPMethod::POST)
    ([&](const crow::request& req) {
        auto json = crow::json::load(req.body);
        if (!json || !json.has("code")) return crow::response(400, "Missing code");
        
        std::string code = json["code"].s();
        std::string tempId = std::to_string(std::chrono::system_clock::now().time_since_epoch().count());
        fs::path tempFile = baseWorkDir / ("mem_input_" + tempId + ".cpp");
        
        std::ofstream out(tempFile.string());
        out << code;
        out.close();

        // Use absolute path for script
        std::string command = "node ../analyze_memory.js \"" + tempFile.string() + "\"";
        
        char buffer[1024];
        std::string result = "";
        FILE* pipe = _popen(command.c_str(), "r");
        if (!pipe) {
            crow::json::wvalue err;
            err["error"] = "Memory Analyzer Pipe Failed";
            return crow::response(500, err);
        }
        
        while (fgets(buffer, sizeof(buffer), pipe) != NULL) {
            result += buffer;
        }
        _pclose(pipe);
        
        fs::remove(tempFile, ec);

        if (result.empty()) {
            crow::json::wvalue err;
            err["error"] = "Memory Analyzer Returned No Data";
            return crow::response(500, err);
        }
        
        crow::response res(result);
        res.set_header("Content-Type", "application/json");
        return res;
    });

    CROW_ROUTE(app, "/api/analyze/cfg").methods(crow::HTTPMethod::POST)
    ([&](const crow::request& req) {
        auto json = crow::json::load(req.body);
        if (!json || !json.has("code")) return crow::response(400, "Missing code");
        
        std::string code = json["code"].s();
        
        // Use temp file to avoid shell injection and command line length limits
        std::string tempId = std::to_string(std::chrono::system_clock::now().time_since_epoch().count());
        fs::path tempFile = baseWorkDir / ("cfg_input_" + tempId + ".cpp");
        
        std::ofstream out(tempFile.string());
        out << code;
        out.close();

        // Run analyzer script with file path instead of raw code
        std::string command = "node ../analyze_cfg.js \"" + tempFile.string() + "\"";
        
        char buffer[1024];
        std::string result = "";
        FILE* pipe = _popen(command.c_str(), "r");
        if (!pipe) {
            crow::json::wvalue err;
            err["error"] = "Analyzer Pipe Failed";
            return crow::response(500, err);
        }
        
        while (fgets(buffer, sizeof(buffer), pipe) != NULL) {
            result += buffer;
        }
        _pclose(pipe);
        
        // Cleanup
        fs::remove(tempFile, ec);

        if (result.empty()) {
            crow::json::wvalue err;
            err["error"] = "CFG Analyzer Returned No Data";
            return crow::response(500, err);
        }

        crow::response res(result);
        res.set_header("Content-Type", "application/json");
        return res;
    });

    CROW_WEBSOCKET_ROUTE(app, "/ws/project/run")
    .onopen([&](crow::websocket::connection& conn) {
        CROW_LOG_INFO << "Project Run WebSocket connection opened: " << &conn;
    })
    .onclose([&](crow::websocket::connection& conn, const std::string& reason, uint16_t /*status_code*/) {
        CROW_LOG_INFO << "Project Run WebSocket connection closed: " << &conn << " Reason: " << reason;
    })
    .onmessage([&](crow::websocket::connection& conn, const std::string& data, bool is_binary) {
        auto msg = crow::json::load(data);
        if (!msg || !msg.has("type")) return;

        std::string type = msg["type"].s();
        
        if (type == "run_project" && msg.has("name")) {
            std::string projectName = msg["name"].s();
            std::thread([&conn, projectName]() {
                RunService::runProjectStreaming(projectName, [&](const std::string& type, const std::string& data) {
                    crow::json::wvalue res;
                    res["type"] = type;
                    res["data"] = data;
                    conn.send_text(res.dump());
                }, [&](HANDLE hStdin) {
                    std::lock_guard<std::mutex> lock(stdinMutex);
                    activeStdinHandles[&conn] = hStdin;
                });
                
                std::lock_guard<std::mutex> lock(stdinMutex);
                activeStdinHandles.erase(&conn);
            }).detach();
        } else if (type == "input" && msg.has("data")) {
            std::string input = std::string(msg["data"].s()) + "\n";
            std::lock_guard<std::mutex> lock(stdinMutex);
            if (activeStdinHandles.count(&conn)) {
                DWORD written;
                WriteFile(activeStdinHandles[&conn], input.c_str(), input.length(), &written, NULL);
            }
        }
    });
    
    CROW_WEBSOCKET_ROUTE(app, "/ws/run")
    .onopen([&](crow::websocket::connection& conn) {
        CROW_LOG_INFO << "WebSocket connection opened: " << &conn;
    })
    .onclose([&](crow::websocket::connection& conn, const std::string& reason, uint16_t /*status_code*/) {
        CROW_LOG_INFO << "WebSocket connection closed: " << &conn << " Reason: " << reason;
    })
    .onmessage([&](crow::websocket::connection& conn, const std::string& data, bool is_binary) {
        auto msg = crow::json::load(data);
        if (!msg || !msg.has("type")) return;

        std::string type = msg["type"].s();

        if (type == "run" && msg.has("code")) {
            std::string code = msg["code"].s();
            std::thread([&sandbox, &conn, code]() {
                sandbox.runCppStreaming(code, [&](const std::string& type, const std::string& data) {
                    crow::json::wvalue res;
                    res["type"] = type;
                    res["data"] = data;
                    conn.send_text(res.dump());
                }, [&](HANDLE hStdin) {
                    std::lock_guard<std::mutex> lock(stdinMutex);
                    activeStdinHandles[&conn] = hStdin;
                });

                std::lock_guard<std::mutex> lock(stdinMutex);
                activeStdinHandles.erase(&conn);
            }).detach();
        } else if (type == "input" && msg.has("data")) {
            std::string input = std::string(msg["data"].s()) + "\n";
            std::lock_guard<std::mutex> lock(stdinMutex);
            if (activeStdinHandles.count(&conn)) {
                DWORD written;
                WriteFile(activeStdinHandles[&conn], input.c_str(), input.length(), &written, NULL);
            }
        }
    });

    const char* port_env = std::getenv("PORT");
    uint16_t port = port_env ? static_cast<uint16_t>(std::stoi(port_env)) : 18080;

    std::cout << "Nebula Backend listening on 0.0.0.0:" << port << std::endl;
    app.bindaddr("0.0.0.0").port(port).multithreaded().run();
    return 0;
}
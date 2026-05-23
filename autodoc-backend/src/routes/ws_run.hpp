#pragma once
#include "crow.h"
#include "services/execution_service/sandbox/sandbox_runner.hpp"

template<typename App>
void registerWebSocketRunRoutes(App& app, SandboxRunner& runner) {
    std::map<crow::websocket::connection*, HANDLE> activeStdinHandles;
    std::mutex stdinMutex;
    
    app.websocket_route("/ws/run")
    .onopen([&](crow::websocket::connection& conn) {
        CROW_LOG_INFO << "WebSocket connection opened: " << &conn;
    })
    .onclose([&](crow::websocket::connection& conn, const std::string& reason) {
        CROW_LOG_INFO << "WebSocket connection closed: " << &conn << " Reason: " << reason;
        {
            std::lock_guard<std::mutex> lock(stdinMutex);
            auto it = activeStdinHandles.find(&conn);
            if (it != activeStdinHandles.end()) {
                CloseHandle(it->second);
                activeStdinHandles.erase(it);
            }
        }
    })
    .onmessage([&](crow::websocket::connection& conn, const std::string& data, bool is_binary) {
        auto msg = crow::json::load(data);
        if (!msg || !msg.has("type")) {
            return;
        }
        
        std::string type = msg["type"].s();
        
        if (type == "run") {
            if (!msg.has("code")) {
                return;
            }

            std::string code = msg["code"].s();

            // Run streaming execution in a separate thread to avoid blocking the WebSocket
            std::thread([&runner, &conn, code, &activeStdinHandles, &stdinMutex]() {
                runner.runCppStreaming(code, 
                    [&](const std::string& type, const std::string& data) {
                        crow::json::wvalue res;
                        res["type"] = type;
                        res["data"] = data;
                        conn.send_text(res.dump());
                    },
                    [&](HANDLE stdinHandle) {
                        // Store stdin handle for this connection
                        {
                            std::lock_guard<std::mutex> lock(stdinMutex);
                            activeStdinHandles[&conn] = stdinHandle;
                        }
                    }
                );
            }).detach();
        } 
        else if (type == "input") {
            // Handle user input from frontend
            if (!msg.has("data")) {
                return;
            }
            
            std::string inputData = msg["data"].s() + "\n";
            
            {
                std::lock_guard<std::mutex> lock(stdinMutex);
                auto it = activeStdinHandles.find(&conn);
                if (it != activeStdinHandles.end()) {
                    HANDLE stdinHandle = it->second;
                    DWORD bytesWritten = 0;
                    
                    if (!WriteFile(stdinHandle, inputData.c_str(), (DWORD)inputData.length(), &bytesWritten, NULL)) {
                        CROW_LOG_ERROR << "Failed to write to stdin: " << GetLastError();
                    }
                }
            }
        }
    });
}

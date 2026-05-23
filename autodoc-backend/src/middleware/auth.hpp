#pragma once
#include "crow.h"
#include <asio.hpp>
#include <string>
#include <iostream>

struct FirebaseAuthMiddleware {
    struct context {
        std::string uid;
        std::string provider;
        bool is_verified = false;
        bool is_authenticated = false;
        bool is_authorized_cloud = false; // Tier 2+ Access
    };

    // Threat Model: Rate limiting state
    std::unordered_map<std::string, std::chrono::steady_clock::time_point> rate_limit_map;

    void before_handle(crow::request& req, crow::response& res, context& ctx) {
        // Threat Model: Request Size Validation (max 10MB)
        if (req.body.size() > 10 * 1024 * 1024) {
            res.code = 413;
            res.body = "{\"error\":\"Payload Too Large\"}";
            res.end();
            return;
        }

        std::string auth_header = req.get_header_value("Authorization");
        
        // 1. Initial Bearer Check
        if (auth_header.empty() || auth_header.substr(0, 7) != "Bearer ") {
            ctx.is_authenticated = false;
            return;
        }

        std::string token = auth_header.substr(7);

        // 2. Query Zero-Trust Auth Sidecar (127.0.0.1:18081)
        try {
            asio::io_context io_context;
            asio::ip::tcp::resolver resolver(io_context);
            asio::ip::tcp::resolver::results_type endpoints = resolver.resolve("127.0.0.1", "18081");

            asio::ip::tcp::socket socket(io_context);
            asio::connect(socket, endpoints);

            // Construct JSON payload
            crow::json::wvalue req_json;
            req_json["token"] = token;
            req_json["projectId"] = "nebula-studio-d612f"; // Threat model: hardcoded/verified backend project ID
            std::string req_body = req_json.dump();

            // Construct HTTP POST request
            std::string request = 
                "POST /verify HTTP/1.1\r\n"
                "Host: 127.0.0.1\r\n"
                "Content-Type: application/json\r\n"
                "Content-Length: " + std::to_string(req_body.length()) + "\r\n"
                "Connection: close\r\n\r\n" + req_body;

            asio::write(socket, asio::buffer(request));

            // Read response
            asio::streambuf response_buf;
            asio::read_until(socket, response_buf, "\r\n\r\n");

            std::istream response_stream(&response_buf);
            std::string http_version;
            unsigned int status_code;
            std::string status_message;
            response_stream >> http_version >> status_code;
            std::getline(response_stream, status_message);

            // Read headers (discard)
            std::string header;
            while (std::getline(response_stream, header) && header != "\r") {}

            // Read body
            std::stringstream body_ss;
            if (response_buf.size() > 0) body_ss << &response_buf;
            asio::error_code error;
            while (asio::read(socket, response_buf, asio::transfer_at_least(1), error)) {
                body_ss << &response_buf;
            }

            std::string res_body = body_ss.str();
            auto res_json = crow::json::load(res_body);

            if (status_code == 200 && res_json && res_json.has("valid") && res_json["valid"].b()) {
                ctx.uid = res_json["uid"].s();
                ctx.provider = res_json["provider"].s();
                ctx.is_verified = res_json["verified"].b();
                ctx.is_authenticated = true;
                ctx.is_authorized_cloud = res_json["authorized"].b();

                // Threat Model: Rate limiting per UID
                auto now = std::chrono::steady_clock::now();
                if (rate_limit_map.find(ctx.uid) != rate_limit_map.end()) {
                    auto last_req = rate_limit_map[ctx.uid];
                    if (std::chrono::duration_cast<std::chrono::milliseconds>(now - last_req).count() < 100) {
                        res.code = 429;
                        res.body = "{\"error\":\"Too Many Requests\"}";
                        res.end();
                        return;
                    }
                }
                rate_limit_map[ctx.uid] = now;

            } else {
                CROW_LOG_WARNING << "Token rejected by sidecar (Threat: fake UID injection / invalid token): " 
                                 << (res_json && res_json.has("error") ? std::string(res_json["error"].s()) : "Unknown");
                ctx.is_authenticated = false;
            }
        } catch (std::exception& e) {
            CROW_LOG_ERROR << "Auth Sidecar connection failed: " << e.what();
            ctx.is_authenticated = false;
        }
    }

    void after_handle(crow::request& req, crow::response& res, context& ctx) {
        // Threat Model: Prevent MIME sniffing & enforce security headers globally
        res.add_header("X-Content-Type-Options", "nosniff");
        res.add_header("X-Frame-Options", "DENY");
    }
};

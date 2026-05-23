#pragma once
#include "crow.h"
#include "services/workspace_service.hpp"
#include "services/build_service.hpp"
#include "services/run_service.hpp"

template<typename App>
void registerProjectRoutes(App& app) {
    CROW_ROUTE(app, "/api/project/create").methods("POST"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            auto body = crow::json::load(req.body);
            if (!body || !body.has("name")) return crow::response(400, "{\"error\":\"Missing project name\"}");
            
            WorkspaceService::createProject(body["name"].s());
            return crow::response(200, "{\"success\":true}");
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/project/build").methods("POST"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            auto body = crow::json::load(req.body);
            if (!body || !body.has("name")) return crow::response(400, "{\"error\":\"Missing project name\"}");
            
            std::string output = BuildService::buildProject(body["name"].s());
            crow::json::wvalue res;
            res["success"] = true;
            res["output"] = output;
            return crow::response(res);
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/project/clean").methods("POST"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            auto body = crow::json::load(req.body);
            if (!body || !body.has("name")) return crow::response(400, "{\"error\":\"Missing project name\"}");
            
            BuildService::cleanProject(body["name"].s());
            return crow::response(200, "{\"success\":true}");
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });
}



#pragma once
#include "crow.h"
#include "services/explorer_service.hpp"

template<typename App>
void registerExplorerRoutes(App& app) {
    CROW_ROUTE(app, "/api/explorer/tree").methods("GET"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            std::string path = req.url_params.get("path") ? req.url_params.get("path") : "";
            auto tree = ExplorerService::getTree(path);
            return crow::response(tree);
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/folder").methods("GET"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            std::string path = req.url_params.get("path") ? req.url_params.get("path") : "";
            auto contents = ExplorerService::getFolderContents(path);
            return crow::response(contents);
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/file/create").methods("POST"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            auto body = crow::json::load(req.body);
            if (!body || !body.has("path")) return crow::response(400, "{\"error\":\"Missing path\"}");
            
            ExplorerService::createFile(body["path"].s());
            return crow::response(200, "{\"success\":true}");
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/folder/create").methods("POST"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            auto body = crow::json::load(req.body);
            if (!body || !body.has("path")) return crow::response(400, "{\"error\":\"Missing path\"}");
            
            ExplorerService::createFolder(body["path"].s());
            return crow::response(200, "{\"success\":true}");
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/file/write").methods("POST"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            auto body = crow::json::load(req.body);
            if (!body || !body.has("path") || !body.has("content")) return crow::response(400, "{\"error\":\"Missing path or content\"}");
            
            ExplorerService::writeFile(body["path"].s(), body["content"].s());
            return crow::response(200, "{\"success\":true}");
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/file/read").methods("GET"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            std::string path = req.url_params.get("path") ? req.url_params.get("path") : "";
            if (path.empty()) return crow::response(400, "{\"error\":\"Missing path\"}");
            
            std::string content = ExplorerService::readFile(path);
            crow::json::wvalue res;
            res["content"] = content;
            return crow::response(res);
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/rename").methods("POST"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            auto body = crow::json::load(req.body);
            if (!body || !body.has("path") || !body.has("newName")) return crow::response(400, "{\"error\":\"Missing path or newName\"}");
            
            ExplorerService::renameItem(body["path"].s(), body["newName"].s());
            return crow::response(200, "{\"success\":true}");
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/move").methods("POST"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            auto body = crow::json::load(req.body);
            if (!body || !body.has("path") || !body.has("newPath")) return crow::response(400, "{\"error\":\"Missing path or newPath\"}");
            
            ExplorerService::moveItem(body["path"].s(), body["newPath"].s());
            return crow::response(200, "{\"success\":true}");
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/duplicate").methods("POST"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            auto body = crow::json::load(req.body);
            if (!body || !body.has("path")) return crow::response(400, "{\"error\":\"Missing path\"}");
            
            ExplorerService::duplicateItem(body["path"].s());
            return crow::response(200, "{\"success\":true}");
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/delete").methods("DELETE"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        
        try {
            std::string path = req.url_params.get("path") ? req.url_params.get("path") : "";
            if (path.empty()) return crow::response(400, "{\"error\":\"Missing path\"}");
            
            ExplorerService::deleteItem(path);
            return crow::response(200, "{\"success\":true}");
        } catch (const std::exception& e) {
            return crow::response(400, std::string("{\"error\":\"") + e.what() + "\"}");
        }
    });

    CROW_ROUTE(app, "/api/explorer/changes").methods("GET"_method, "OPTIONS"_method)
    ([&app](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) return crow::response(200);
        auto& ctx = app.template get_context<FirebaseAuthMiddleware>(req);
        if (!ctx.is_authenticated) return crow::response(401, "{\"error\":\"Missing or invalid token\"}");
        if (!ctx.is_authorized_cloud) return crow::response(403, "{\"error\":\"Email verification required\"}");
        // Simple mock for now
        return crow::response(200, "{\"success\":true, \"changes\": []}");
    });
}

#pragma once
#include "crow.h"
#include "services/execution_service/sandbox/sandbox_runner.hpp"

template<typename App>
void registerRunRoutes(App& app, SandboxRunner& runner) {
    
    CROW_ROUTE(app, "/api/run").methods("POST"_method, "OPTIONS"_method)
    ([&runner](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) { return crow::response(200); }
        
        try {
            auto body = crow::json::load(req.body);
            if (!body) {
                return crow::response(400, "{\"error\":\"Invalid JSON payload\"}");
            }
            if (!body.has("code")) {
                return crow::response(400, "{\"error\":\"Missing 'code' field in JSON\"}");
            }

            std::string code;
            try {
                code = body["code"].s();
            } catch (...) {
                return crow::response(400, "{\"error\":\"'code' field must be a string\"}");
            }

            auto result = runner.runCpp(code);

            crow::json::wvalue res;
            res["success"] = result.success;
            res["status"] = result.status;
            res["output"] = result.output;
            res["error"] = result.error;
            res["exitCode"] = result.exitCode;
            res["executionTime"] = result.executionTime;

            return crow::response{res};
        } catch (const std::exception& e) {
            crow::json::wvalue res;
            res["success"] = false;
            res["error"] = std::string("Internal Server Error: ") + e.what();
            return crow::response(500, res);
        } catch (...) {
            return crow::response(500, "{\"error\":\"Unknown Internal Server Error\"}");
        }
    });
}

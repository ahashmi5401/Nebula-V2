#pragma once
#include "crow.h"

template<typename App>
void registerHealthRoutes(App& app) {

    CROW_ROUTE(app, "/")
    ([]() {
        return "Auto-Doc Engine is running 🚀";
    });

    CROW_ROUTE(app, "/health")
    ([]() {
        crow::json::wvalue x;
        x["status"] = "ok";
        return x;
    });

    CROW_ROUTE(app, "/api/health").methods("GET"_method, "OPTIONS"_method)
    ([](const crow::request& req) {
        if (req.method == crow::HTTPMethod::Options) { return crow::response(200); }

        crow::json::wvalue body;
        body["status"] = "ok";
        body["service"] = "Auto-Doc Engine C++ Production API";
        return crow::response(200, body);
    });
}

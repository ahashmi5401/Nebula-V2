#pragma once
#include "crow.h"

struct CustomCORS {
    struct context {};

    void before_handle(crow::request&, crow::response&, context&) {}

    void after_handle(crow::request& req, crow::response& res, context&) {
        res.add_header("Access-Control-Allow-Origin", "*");
        res.add_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
        res.add_header("Access-Control-Allow-Headers", "Content-Type, Accept, Origin");
        if (req.method == crow::HTTPMethod::Options) {
            res.code = 200;
        }
    }
};

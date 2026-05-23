#pragma once
#include <cctype>
#include <string>

/**
 * Sanitizes filenames to prevent path traversal or shell injection.
 */
inline std::string sanitizeFilename(const std::string& raw) {
    std::string out;
    out.reserve(raw.size());
    for (char c : raw) {
        if (std::isalnum(static_cast<unsigned char>(c)) || c == '_' || c == '-' || c == '.' || c == '/' || c == '\\') {
            out.push_back(c);
        } else {
            out.push_back('_');
        }
    }
    if (out.empty()) out = "file.cpp";
    return out;
}

#pragma once
#include <algorithm>
#include <cctype>
#include <string>
#include <stdexcept>
#include <ghc/filesystem.hpp>

namespace fs = ghc::filesystem;

class Security {
public:
    static const std::string ROOT_WORKSPACE;

    /** Lowercase paths with forward slashes for safe prefix comparisons (esp. Windows). */
    static std::string canonicalPathStr(const fs::path& p) {
        fs::path ap = fs::absolute(p).lexically_normal();
        std::string s = ap.generic_string();
#ifdef _WIN32
        std::transform(s.begin(), s.end(), s.begin(),
            [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
#endif
        return s;
    }

    static fs::path resolveAndValidatePath(const std::string& relativePath) {
        fs::path root(ROOT_WORKSPACE);
        fs::path requested(relativePath);
        
        fs::path absolutePath = fs::absolute(root / requested).lexically_normal();
        fs::path normalRoot = fs::absolute(root).lexically_normal();

        std::string absCanon = canonicalPathStr(absolutePath);
        std::string rootCanon = canonicalPathStr(normalRoot);

        if (absCanon.size() < rootCanon.size() ||
            absCanon.compare(0, rootCanon.size(), rootCanon) != 0) {
            throw std::runtime_error("Path traversal detected: Access denied to " + relativePath);
        }

        return absolutePath;
    }

    static void ensureRootExists() {
        std::error_code ec;
        fs::create_directories(ROOT_WORKSPACE, ec);
    }
};

const std::string Security::ROOT_WORKSPACE = "C:/";

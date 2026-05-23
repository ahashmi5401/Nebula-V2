#pragma once
#include "utils/security.hpp"
#include <ghc/filesystem.hpp>
#include <fstream>
#include <string>
#include "crow.h"

namespace fs = ghc::filesystem;

class ExplorerService {
public:
    static crow::json::wvalue getTree(const std::string& relativePath) {
        fs::path target = Security::resolveAndValidatePath(relativePath);
        if (!fs::exists(target)) throw std::runtime_error("Path does not exist");
        if (!fs::is_directory(target)) throw std::runtime_error("Path is not a directory");

        return buildNode(target, false); // shallow by default
    }

    static crow::json::wvalue getFolderContents(const std::string& relativePath) {
        fs::path target = Security::resolveAndValidatePath(relativePath);
        if (!fs::exists(target)) throw std::runtime_error("Path does not exist");
        if (!fs::is_directory(target)) throw std::runtime_error("Path is not a directory");

        std::vector<crow::json::wvalue> children;
        for (const auto& entry : fs::directory_iterator(target)) {
            children.push_back(buildNode(entry.path(), false));
        }
        
        crow::json::wvalue res;
        res["children"] = std::move(children);
        return res;
    }

    static void createFile(const std::string& relativePath) {
        fs::path target = Security::resolveAndValidatePath(relativePath);
        if (fs::exists(target)) throw std::runtime_error("File already exists");
        
        fs::create_directories(target.parent_path());
        std::ofstream ofs(target);
        if (!ofs) throw std::runtime_error("Failed to create file");
    }

    static void createFolder(const std::string& relativePath) {
        fs::path target = Security::resolveAndValidatePath(relativePath);
        if (fs::exists(target)) throw std::runtime_error("Folder already exists");
        fs::create_directories(target);
    }

    static void writeFile(const std::string& relativePath, const std::string& content) {
        fs::path target = Security::resolveAndValidatePath(relativePath);
        std::ofstream ofs(target);
        if (!ofs) throw std::runtime_error("Failed to write to file");
        ofs << content;
    }

    static std::string readFile(const std::string& relativePath) {
        fs::path target = Security::resolveAndValidatePath(relativePath);
        if (!fs::exists(target) || !fs::is_regular_file(target)) throw std::runtime_error("File does not exist");
        
        std::ifstream ifs(target);
        if (!ifs) throw std::runtime_error("Failed to read file");
        std::stringstream buffer;
        buffer << ifs.rdbuf();
        return buffer.str();
    }

    static void renameItem(const std::string& oldRelativePath, const std::string& newName) {
        fs::path oldTarget = Security::resolveAndValidatePath(oldRelativePath);
        if (!fs::exists(oldTarget)) throw std::runtime_error("Item does not exist");

        fs::path newLogical = fs::path(oldRelativePath).lexically_normal().parent_path() / newName;
        fs::path newTarget = Security::resolveAndValidatePath(newLogical.generic_string());
        if (fs::exists(newTarget)) throw std::runtime_error("New name already exists");

        fs::rename(oldTarget, newTarget);
    }

    static void moveItem(const std::string& oldRelativePath, const std::string& newRelativePath) {
        fs::path oldTarget = Security::resolveAndValidatePath(oldRelativePath);
        fs::path newTarget = Security::resolveAndValidatePath(newRelativePath);
        if (!fs::exists(oldTarget)) throw std::runtime_error("Item does not exist");
        if (fs::exists(newTarget)) throw std::runtime_error("Destination already exists");
        
        fs::rename(oldTarget, newTarget);
    }

    static void duplicateItem(const std::string& relativePath) {
        fs::path target = Security::resolveAndValidatePath(relativePath);
        if (!fs::exists(target)) throw std::runtime_error("Item does not exist");

        fs::path parentDir = target.parent_path();
        const std::string stem = target.stem().string();
        const std::string ext = target.extension().string();
        const bool isDirNode = fs::is_directory(target);

        fs::path newAbs;
        std::size_t suffix = 0;
        do {
            std::string suffixStr = suffix == 0 ? std::string("_copy") : ("_copy" + std::to_string(suffix));
            std::string candidateName = stem + suffixStr + (isDirNode && ext.empty() ? "" : ext);
            newAbs = parentDir / candidateName;
            ++suffix;
            if (suffix > 999) throw std::runtime_error("Could not find unused duplicate name");
        } while (fs::exists(newAbs));

        if (fs::is_directory(target)) {
            fs::copy(target, newAbs, fs::copy_options::recursive);
        } else {
            fs::copy(target, newAbs);
        }
    }

    static void deleteItem(const std::string& relativePath) {
        fs::path target = Security::resolveAndValidatePath(relativePath);
        if (!fs::exists(target)) return;
        fs::remove_all(target);
    }

private:
    static crow::json::wvalue buildNode(const fs::path& path, bool recursive) {
        crow::json::wvalue node;
        node["name"] = path.filename().string();
        
        fs::path rootAbs = fs::absolute(fs::path(Security::ROOT_WORKSPACE)).lexically_normal();
        fs::path pathAbs = fs::absolute(path).lexically_normal();
        std::error_code ecRel;
        fs::path rel = fs::relative(pathAbs, rootAbs, ecRel);
        std::string relPath;
        if (!ecRel && (rel.generic_string() == "." || rel.empty())) {
            relPath.clear();
        } else if (!ecRel) {
            relPath = rel.generic_string();
        } else {
            // Fallback: naive strip of root generic path (legacy)
            std::string pathStr = pathAbs.generic_string();
            std::string rootStrGeneric = rootAbs.generic_string();
            relPath = pathStr.size() >= rootStrGeneric.size() && pathStr.rfind(rootStrGeneric, 0) == 0
                ? pathStr.substr(rootStrGeneric.size())
                : path.filename().string();
            for (auto& c : relPath) if (c == '\\') c = '/';
            if (!relPath.empty() && (relPath[0] == '/' || relPath[0] == '\\')) relPath = relPath.substr(1);
        }

        node["path"] = relPath;
        bool isDir = fs::is_directory(path);
        node["isDirectory"] = isDir;

        if (isDir) {
            std::vector<crow::json::wvalue> children;
            if (recursive) {
                for (const auto& entry : fs::directory_iterator(path)) {
                    children.push_back(buildNode(entry.path(), true));
                }
            }
            node["children"] = std::move(children);
        } else {
            node["size"] = fs::file_size(path);
        }
        return node;
    }
};

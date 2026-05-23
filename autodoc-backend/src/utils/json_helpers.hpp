#pragma once
#include <string>
#include <algorithm>

/**
 * Sanitizes a string to ensure it is valid UTF-8 for JSON serialization.
 * Replaces invalid bytes with the Unicode replacement character.
 */
inline std::string sanitizeUtf8(const std::string& str) {
    std::string result;
    result.reserve(str.size());
    for (size_t i = 0; i < str.size(); ++i) {
        unsigned char c = str[i];
        if (c < 128) {
            result += c;
        } else if ((c & 0xE0) == 0xC0) {
            if (i + 1 < str.size() && (str[i + 1] & 0xC0) == 0x80) {
                result += c;
                result += str[++i];
            } else {
                result += "?";
            }
        } else if ((c & 0xF0) == 0xE0) {
            if (i + 2 < str.size() && (str[i + 1] & 0xC0) == 0x80 && (str[i + 2] & 0xC0) == 0x80) {
                result += c;
                result += str[++i];
                result += str[++i];
            } else {
                result += "?";
            }
        } else if ((c & 0xF8) == 0xF0) {
            if (i + 3 < str.size() && (str[i + 1] & 0xC0) == 0x80 && (str[i + 2] & 0xC0) == 0x80 && (str[i + 3] & 0xC0) == 0x80) {
                result += c;
                result += str[++i];
                result += str[++i];
                result += str[++i];
            } else {
                result += "?";
            }
        } else {
            result += "?";
        }
    }
    return result;
}

#include "share.h"

// Version, count, then 12 bytes a game: id (5), minutes (3), first day (2), last day (2). A checksum closes it.
#define FORMAT 1
#define DAY_ZERO 17167 // 2017-01-01, before any Switch was sold

static const char DIGITS[] = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-./:+";
#define BASE 41 // Three of these hold two bytes: 41^3 > 65536

int share_is_game(uint64_t id) { return (id >> 48) == 0x0100 && (id & 0xFFF) == 0 && id != 0x0100000000000000ull; }

static uint16_t day(uint64_t unix_seconds) {
    uint64_t days = unix_seconds / 86400;
    return days <= DAY_ZERO ? 0 : days - DAY_ZERO > 0xFFFF ? 0xFFFF : (uint16_t)(days - DAY_ZERO);
}

static uint16_t crc16(const uint8_t *bytes, size_t len) {
    uint16_t crc = 0xFFFF;
    for (size_t i = 0; i < len; i++) {
        crc ^= (uint16_t)(bytes[i] << 8);
        for (int b = 0; b < 8; b++) crc = crc & 0x8000 ? (uint16_t)(crc << 1 ^ 0x1021) : (uint16_t)(crc << 1);
    }
    return crc;
}

void share_encode(const Played *games, size_t count, char *out) {
    uint8_t bytes[4 + 12 * GAMES_PER_CODE];
    size_t n = 0;
    if (count > GAMES_PER_CODE) count = GAMES_PER_CODE;
    bytes[n++] = FORMAT;
    bytes[n++] = (uint8_t)count;
    for (size_t i = 0; i < count; i++) {
        uint64_t id = games[i].id >> 12 & 0xFFFFFFFFFull;
        uint32_t mins = games[i].mins > 0xFFFFFF ? 0xFFFFFF : games[i].mins;
        uint16_t first = day(games[i].first), last = day(games[i].last);
        for (int s = 32; s >= 0; s -= 8) bytes[n++] = (uint8_t)(id >> s);
        for (int s = 16; s >= 0; s -= 8) bytes[n++] = (uint8_t)(mins >> s);
        bytes[n++] = (uint8_t)(first >> 8), bytes[n++] = (uint8_t)first;
        bytes[n++] = (uint8_t)(last >> 8), bytes[n++] = (uint8_t)last;
    }
    uint16_t crc = crc16(bytes, n);
    bytes[n++] = (uint8_t)(crc >> 8), bytes[n++] = (uint8_t)crc;
    for (size_t i = 0; i < n; i += 2) {
        uint32_t v = (uint32_t)bytes[i] << 8 | bytes[i + 1];
        *out++ = DIGITS[v / (BASE * BASE)], *out++ = DIGITS[v / BASE % BASE], *out++ = DIGITS[v % BASE];
    }
    *out = 0;
}

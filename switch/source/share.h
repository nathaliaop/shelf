// What travels in the QR code. Read by src/services/imports/switchCode.ts, so change both together.
#pragma once
#include <stddef.h>
#include <stdint.h>

typedef struct {
    uint64_t id;
    uint32_t mins;
    uint64_t first; // Unix seconds, 0 when unknown
    uint64_t last;
} Played;

// As many as still make a code a phone reads easily from the console's own screen.
#define GAMES_PER_CODE 100
#define SHARE_MAX_CHARS ((4 + 12 * GAMES_PER_CODE) / 2 * 3 + 1)

// Real games only: menus and homebrew have other kinds of ids.
int share_is_game(uint64_t id);
// Writes capitals, digits and - . / : + only, which QR codes store tightly and links allow.
void share_encode(const Played *games, size_t count, char *out);

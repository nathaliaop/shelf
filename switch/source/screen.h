// Draws the whole screen into plain pixels. Knows nothing about the console, so a computer can draw it too.
#pragma once
#include <stdint.h>

#define SCREEN_W 1280
#define SCREEN_H 720

typedef struct {
    const char *title;
    const char *lines[8]; // One paragraph each, NULL after the last
    const char *note_head; // Optional post-it heading (e.g. game count & hours)
    const char *note_body; // Optional post-it status line (e.g. Wi-Fi status)
    const char *keys[5];  // Buttons and what they do ("A  Label"), NULL after the last
    const char *link;     // Goes before the code, or "" for the bare code
    const char *code;     // NULL for a screen with no QR code
} Screen;

// 0 when the font cannot be read.
int screen_init(const void *font);
// `stride` in pixels. 0 when the code did not fit.
int screen_draw(uint32_t *pixels, uint32_t stride, const Screen *screen);

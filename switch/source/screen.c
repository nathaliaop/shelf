#include "screen.h"
#include <stdlib.h>
#include <string.h>
#include "qrcodegen.h"
#define STB_TRUETYPE_IMPLEMENTATION
#define STBTT_STATIC
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wunused-function"
#include "stb_truetype.h"
#pragma GCC diagnostic pop

#define RGB(r, g, b) (0xFF000000u | (uint32_t)(b) << 16 | (uint32_t)(g) << 8 | (uint32_t)(r))
#define PAPER RGB(0xFA, 0xFC, 0xFF)
#define GRID RGB(0xD8, 0xE3, 0xF3)
#define INK RGB(0x2B, 0x33, 0x55)
#define RED RGB(0x7D, 0x23, 0x28)
#define WHITE RGB(255, 255, 255)
#define BLACK RGB(0, 0, 0)

#define CARD 688
#define CARD_X (SCREEN_W - CARD - 16)
#define CARD_Y 16
#define TEXT_X 44
#define TEXT_END (CARD_X - 32)

static stbtt_fontinfo font;
static uint32_t *px;
static uint32_t line;

int screen_init(const void *data) { return stbtt_InitFont(&font, data, stbtt_GetFontOffsetForIndex(data, 0)); }

static void box(int x, int y, int w, int h, uint32_t color) {
    for (int j = y < 0 ? 0 : y; j < y + h && j < SCREEN_H; j++)
        for (int i = x < 0 ? 0 : x; i < x + w && i < SCREEN_W; i++) px[j * line + i] = color;
}

static uint32_t mix(uint32_t under, uint32_t over, int a) {
    uint32_t out = 0xFF000000u;
    for (int s = 0; s < 24; s += 8) out |= (((under >> s & 255) * (255 - a) + (over >> s & 255) * a) / 255) << s;
    return out;
}

static int next_char(const char **text) {
    const unsigned char *s = (const unsigned char *)*text;
    int len = *s < 0x80 ? 1 : *s < 0xE0 ? 2 : *s < 0xF0 ? 3 : 4;
    int c = len == 1 ? *s : *s & (0x7F >> len);
    for (int i = 1; i < len; i++) {
        if ((s[i] & 0xC0) != 0x80) { len = i; c = '?'; break; }
        c = c << 6 | (s[i] & 0x3F);
    }
    *text += len;
    return c;
}

static float width(const char *text, const char *end, float scale) {
    float w = 0;
    while (text < end) {
        int advance, left;
        stbtt_GetCodepointHMetrics(&font, next_char(&text), &advance, &left);
        w += advance * scale;
    }
    return w;
}

static void write_line(const char *text, const char *end, float x, int baseline, float scale, uint32_t color) {
    while (text < end) {
        int c = next_char(&text), advance, left, w, h, dx, dy;
        stbtt_GetCodepointHMetrics(&font, c, &advance, &left);
        unsigned char *ink = stbtt_GetCodepointBitmap(&font, scale, scale, c, &w, &h, &dx, &dy);
        for (int j = 0; ink && j < h; j++)
            for (int i = 0; i < w; i++) {
                int X = (int)x + dx + i, Y = baseline + dy + j;
                if (X >= 0 && X < SCREEN_W && Y >= 0 && Y < SCREEN_H) px[Y * line + X] = mix(px[Y * line + X], color, ink[j * w + i]);
            }
        stbtt_FreeBitmap(ink, NULL);
        x += advance * scale;
    }
}

// Breaks between words, or inside one too long for a line, such as an address. Returns the next free height.
static int paragraph(const char *text, int y, float size, int end_x, uint32_t color) {
    float scale = stbtt_ScaleForPixelHeight(&font, size);
    while (*text) {
        const char *end = text, *fits = NULL;
        while (*end) {
            const char *after = end;
            next_char(&after);
            if (width(text, after, scale) > end_x - TEXT_X) break;
            if (*after == ' ' || !*after) fits = after;
            end = after;
        }
        if (fits) end = fits;
        if (end == text) next_char(&end);
        write_line(text, end, TEXT_X, y + (int)(size * 0.8f), scale, color);
        y += (int)(size * 1.2f);
        text = end;
        while (*text == ' ') text++;
    }
    return y;
}

static int draw_code(const char *link, const char *code) {
    static uint8_t qr[qrcodegen_BUFFER_LEN_MAX], temp[qrcodegen_BUFFER_LEN_MAX], a[qrcodegen_BUFFER_LEN_MAX], b[qrcodegen_BUFFER_LEN_MAX];
    size_t link_len = strlen(link);
    if (link_len > 300) return 0;
    struct qrcodegen_Segment parts[2] = {qrcodegen_makeBytes((const uint8_t *)link, link_len, a), qrcodegen_makeAlphanumeric(code, b)};
    if (!qrcodegen_encodeSegments(parts, 2, qrcodegen_Ecc_LOW, temp, qr)) return 0;
    int size = qrcodegen_getSize(qr), dot = CARD / (size + 8); // Four empty dots around it, which readers need
    int at = (CARD - size * dot) / 2;
    for (int y = 0; y < size; y++)
        for (int x = 0; x < size; x++)
            if (qrcodegen_getModule(qr, x, y)) box(CARD_X + at + x * dot, CARD_Y + at + y * dot, dot, dot, BLACK);
    return 1;
}

int screen_draw(uint32_t *pixels, uint32_t stride, const Screen *screen) {
    px = pixels, line = stride;
    box(0, 0, SCREEN_W, SCREEN_H, PAPER);
    for (int x = 0; x < SCREEN_W; x += 40) box(x, 0, 1, SCREEN_H, GRID);
    for (int y = 0; y < SCREEN_H; y += 40) box(0, y, SCREEN_W, 1, GRID);
    int end_x = screen->code ? TEXT_END : SCREEN_W - TEXT_X;
    int y = paragraph(screen->title, 40, 56, end_x, INK);
    box(TEXT_X, y + 2, 110, 6, RED);
    y += 36;
    for (int i = 0; i < 8 && screen->lines[i]; i++) y = paragraph(screen->lines[i], y, 28, end_x, INK) + 16;
    int keys = 0;
    while (keys < 5 && screen->keys[keys]) keys++;
    for (int i = 0; i < keys; i++) paragraph(screen->keys[i], SCREEN_H - 32 - (keys - i) * 34, 24, end_x, RED);
    if (!screen->code) return 1;
    box(CARD_X, CARD_Y, CARD, CARD, WHITE);
    return draw_code(screen->link, screen->code);
}

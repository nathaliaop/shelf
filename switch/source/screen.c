#include "screen.h"
#include <math.h>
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
#define PAPER RGB(0x1C, 0x21, 0x38)
#define GRID RGB(0x28, 0x2F, 0x4E)
#define INK RGB(0xFB, 0xEE, 0xE6)
#define MUTED RGB(0xB8, 0xC2, 0xDC)
#define CORAL RGB(0xFF, 0x8F, 0x7A)
#define CORAL_LIGHT RGB(0xFF, 0xCA, 0xBE)
#define POSTIT RGB(0xFF, 0xD9, 0x5C)
#define POSTIT_TOP RGB(0xF0, 0xC6, 0x46)
#define POSTIT_FOLD RGB(0xDC, 0xAF, 0x32)
#define POSTIT_LINE RGB(0xD8, 0xAE, 0x36)
#define POSTIT_LBL RGB(0x7A, 0x58, 0x10)
#define SHADOW RGB(0x08, 0x0A, 0x16)
#define CARD_BG RGB(0xFC, 0xFA, 0xF5)
#define QR_INK RGB(0x12, 0x14, 0x1E)

#define CARD 592
#define CARD_X (SCREEN_W - CARD - 44)
#define CARD_Y ((SCREEN_H - CARD) / 2 + 12)
#define TEXT_X 48
#define TEXT_END (CARD_X - 44)

static stbtt_fontinfo font;
static uint32_t *px;
static uint32_t line;

int screen_init(const void *data) { return stbtt_InitFont(&font, data, stbtt_GetFontOffsetForIndex(data, 0)); }

static uint32_t mix(uint32_t under, uint32_t over, int a) {
    uint32_t out = 0xFF000000u;
    for (int s = 0; s < 24; s += 8) out |= (((under >> s & 255) * (255 - a) + (over >> s & 255) * a) / 255) << s;
    return out;
}

static void put(int x, int y, uint32_t color, int a) {
    if (x < 0 || x >= SCREEN_W || y < 0 || y >= SCREEN_H || a <= 0) return;
    px[y * line + x] = a >= 255 ? color : mix(px[y * line + x], color, a);
}

static void box(int x, int y, int w, int h, uint32_t color) {
    for (int j = y < 0 ? 0 : y; j < y + h && j < SCREEN_H; j++)
        for (int i = x < 0 ? 0 : x; i < x + w && i < SCREEN_W; i++) px[j * line + i] = color;
}

static void box_alpha(int x, int y, int w, int h, uint32_t color, int a) {
    for (int j = y < 0 ? 0 : y; j < y + h && j < SCREEN_H; j++)
        for (int i = x < 0 ? 0 : x; i < x + w && i < SCREEN_W; i++) px[j * line + i] = mix(px[j * line + i], color, a);
}

static void pill(int x, int y, int w, int h, uint32_t color) {
    float r = h * 0.5f;
    float cy = y + r;
    float lx = x + r, rx = x + w - r;
    for (int j = y - 1; j <= y + h + 1; j++) {
        for (int i = x - 1; i <= x + w + 1; i++) {
            float cx = i < lx ? lx : (i > rx ? rx : (float)i);
            float dx = (float)i - cx, dy = (float)j - cy;
            float dist = sqrtf(dx * dx + dy * dy);
            float cov = r + 0.5f - dist;
            if (cov > 0.0f) put(i, j, color, cov >= 1.0f ? 255 : (int)(cov * 255.0f));
        }
    }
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

static int paragraph_at(const char *text, int start_x, int y, float size, int end_x, uint32_t color) {
    float scale = stbtt_ScaleForPixelHeight(&font, size);
    while (*text) {
        const char *end = text, *fits = NULL;
        while (*end) {
            const char *after = end;
            next_char(&after);
            if (width(text, after, scale) > end_x - start_x) break;
            if (*after == ' ' || !*after) fits = after;
            end = after;
        }
        if (fits) end = fits;
        if (end == text) next_char(&end);
        write_line(text, end, (float)start_x, y + (int)(size * 0.8f), scale, color);
        y += (int)(size * 1.2f);
        text = end;
        while (*text == ' ') text++;
    }
    return y;
}

static void draw_postit(int x, int y, int w, int h, const char *head, const char *body) {
    int fold = 32;
    // Soft drop shadow with clipped bottom-right corner
    for (int j = 0; j < h + 4; j++) {
        int cut = j > h - fold ? j - (h - fold) : 0;
        int rw = w + 2 - cut;
        if (rw > 0) box_alpha(x + 6, y + 7 + j, rw, 1, SHADOW, 165);
    }
    // Main post-it body with clipped bottom-right corner
    for (int j = 0; j < h; j++) {
        int cut = j > h - fold ? j - (h - fold) : 0;
        uint32_t col = j < 24 ? POSTIT_TOP : POSTIT;
        box(x, y + j, w - cut, 1, col);
    }
    // Subtle shadow just under the folded corner + folded flap
    for (int j = 0; j < fold; j++) {
        box_alpha(x + w - fold - 3, y + h - fold + j, fold - j + 3, 1, POSTIT_FOLD, 120);
        box(x + w - fold, y + h - fold + j, fold - j, 1, POSTIT_FOLD);
    }
    int tx = x + 26, end_x = x + w - 26;
    int cy = y + 40;
    if (head && *head) {
        cy = paragraph_at(head, tx, cy, 32, end_x, PAPER);
    }
    if (body && *body) {
        box(tx, cy + 8, w - 52, 2, POSTIT_LINE);
        cy = paragraph_at("WI-FI", tx, cy + 20, 17, end_x, POSTIT_LBL);
        paragraph_at(body, tx, cy + 2, 25, end_x - 10, PAPER);
    }
}

static void draw_coral_tape(int card_x, int card_y, int card_w) {
    // Diagonal-striped coral washi tape, tilted -3.5 deg across top edge of QR card (clear of QR quiet zone)
    float tw = 188.0f, th = 32.0f;
    float cx = card_x + card_w * 0.5f;
    float cy = card_y - 8.0f;
    float ang = -0.061f; // ~ -3.5 degrees
    float ca = cosf(ang), sa = sinf(ang);
    int pad = 116;
    for (int sy = (int)(cy - 36); sy <= (int)(cy + 36); sy++) {
        for (int sx = (int)(cx - pad); sx <= (int)(cx + pad); sx++) {
            // Soft drop shadow offset (+3, +4)
            float sdx = (sx - 3) - cx, sdy = (sy - 4) - cy;
            float slx = sdx * ca + sdy * sa;
            float sly = -sdx * sa + sdy * ca;
            if (fabsf(slx) <= tw * 0.5f && fabsf(sly) <= th * 0.5f) {
                put(sx, sy, SHADOW, 68);
            }
        }
    }
    for (int sy = (int)(cy - 36); sy <= (int)(cy + 36); sy++) {
        for (int sx = (int)(cx - pad); sx <= (int)(cx + pad); sx++) {
            float dx = sx - cx, dy = sy - cy;
            float lx = dx * ca + dy * sa;
            float ly = -dx * sa + dy * ca;
            if (fabsf(lx) <= tw * 0.5f && fabsf(ly) <= th * 0.5f) {
                int diag = (int)(lx + ly + 500.0f);
                int stripe = (diag % 12) < 8;
                put(sx, sy, stripe ? CORAL : CORAL_LIGHT, stripe ? 232 : 215);
            }
        }
    }
}

static void draw_key_row(const char *spec, int y, int end_x) {
    const char *sep = strstr(spec, "  ");
    if (!sep) {
        paragraph_at(spec, TEXT_X, y, 24, end_x, INK);
        return;
    }
    float btn_scale = stbtt_ScaleForPixelHeight(&font, 20);
    float bw = width(spec, sep, btn_scale);
    int ph = 32;
    int pw = (int)bw + 18;
    if (pw < ph) pw = ph; // Perfect circle for single-letter keys like A, Y, +, X
    pill(TEXT_X, y, pw, ph, CORAL);
    float bx = TEXT_X + (pw - bw) * 0.5f;
    write_line(spec, sep, bx, y + 23, btn_scale, PAPER);
    paragraph_at(sep + 2, TEXT_X + pw + 14, y + 3, 24, end_x, INK);
}

static int draw_code(const char *link, const char *code) {
    static uint8_t qr[qrcodegen_BUFFER_LEN_MAX], temp[qrcodegen_BUFFER_LEN_MAX], a[qrcodegen_BUFFER_LEN_MAX], b[qrcodegen_BUFFER_LEN_MAX];
    size_t link_len = strlen(link);
    if (link_len > 300) return 0;
    struct qrcodegen_Segment parts[2] = {qrcodegen_makeBytes((const uint8_t *)link, link_len, a), qrcodegen_makeAlphanumeric(code, b)};
    if (!qrcodegen_encodeSegments(parts, 2, qrcodegen_Ecc_LOW, temp, qr)) return 0;
    int size = qrcodegen_getSize(qr), dot = CARD / (size + 8); // Quiet zone around QR
    int at = (CARD - size * dot) / 2;
    for (int y = 0; y < size; y++)
        for (int x = 0; x < size; x++)
            if (qrcodegen_getModule(qr, x, y)) box(CARD_X + at + x * dot, CARD_Y + at + y * dot, dot, dot, QR_INK);
    return 1;
}

int screen_draw(uint32_t *pixels, uint32_t stride, const Screen *screen) {
    px = pixels, line = stride;
    box(0, 0, SCREEN_W, SCREEN_H, PAPER);
    for (int x = 0; x < SCREEN_W; x += 40) box(x, 0, 1, SCREEN_H, GRID);
    for (int y = 0; y < SCREEN_H; y += 40) box(0, y, SCREEN_W, 1, GRID);

    int end_x = screen->code ? TEXT_END : SCREEN_W - TEXT_X;
    int y = paragraph_at(screen->title, TEXT_X, 40, 56, end_x, INK);
    box(TEXT_X, y + 2, 110, 6, CORAL);
    y += 32;
    for (int i = 0; i < 8 && screen->lines[i]; i++) y = paragraph_at(screen->lines[i], TEXT_X, y, 26, end_x, MUTED) + 12;

    if (screen->note_head || screen->note_body) {
        int py = y + 14;
        if (py < 276) py = 276;
        int pw = end_x - TEXT_X;
        if (pw > 490) pw = 490;
        draw_postit(TEXT_X, py, pw, 206, screen->note_head, screen->note_body);
    }

    int keys = 0;
    while (keys < 5 && screen->keys[keys]) keys++;
    for (int i = 0; i < keys; i++) draw_key_row(screen->keys[i], SCREEN_H - 36 - (keys - i) * 44, end_x);

    if (!screen->code) return 1;
    // Drop shadow + crisp white collage card + coral striped washi tape
    box_alpha(CARD_X + 10, CARD_Y + 12, CARD, CARD, SHADOW, 165);
    box(CARD_X, CARD_Y, CARD, CARD, CARD_BG);
    int ok = draw_code(screen->link, screen->code);
    draw_coral_tape(CARD_X, CARD_Y, CARD);
    return ok;
}

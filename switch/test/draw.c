// Draws the console's screen on a computer: draw FONT.ttf GAMES OUT.ppm [LINK]. Prints the code it drew.
#include <stdio.h>
#include <stdlib.h>
#include "../source/screen.h"
#include "../source/share.h"

int main(int argc, char **argv) {
    if (argc < 4) return 2;
    FILE *f = fopen(argv[1], "rb");
    static unsigned char font[8 << 20];
    if (!f || !fread(font, 1, sizeof font, f) || !screen_init(font)) return 3;
    static Played games[GAMES_PER_CODE];
    int count = atoi(argv[2]);
    // Breath of the Wild and Mario Odyssey first, then made-up ones.
    for (int i = 0; i < count && i < GAMES_PER_CODE; i++)
        games[i] = (Played){0x0100000000000000ull | (i ? 0x100000000000ull + (unsigned long long)i * 7919 * 4096 * 9973 % 0xFFFFFFFFF000ull / 4096 * 4096 : 0x7EF00011E000ull), 60 + i * 977, 1500000000 + i * 86400ull, 1700000000 + i * 86400ull};
    if (count > 1) games[1].id = 0x0100000000010000ull;
    static char code[SHARE_MAX_CHARS];
    share_encode(games, (size_t)count, code);
    static uint32_t px[SCREEN_W * SCREEN_H];
    Screen s = {.title = "shelf", .link = argc > 4 ? argv[4] : "SHELF:", .code = code,
                .lines = {"No shelf, abra Ajustes, depois \"Tempo de jogo do Switch 1\", e leia este código.", "42 jogos, 1234 horas", argc > 4 ? "https://my-shelf-address.vercel.app" : 0},
                .keys = {"X  Trocar de pessoa (Alguém)", "Y  Link para a câmera do celular", "+  Sair"}};
    if (!screen_draw(px, SCREEN_W, &s)) return 4;
    f = fopen(argv[3], "wb");
    fprintf(f, "P6 %d %d 255\n", SCREEN_W, SCREEN_H);
    for (int i = 0; i < SCREEN_W * SCREEN_H; i++) fwrite(&px[i], 1, 3, f);
    fclose(f);
    puts(code);
    return 0;
}

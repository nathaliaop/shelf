// Shows the console's play times as a QR code for shelf. Reads only, and never connects to anything.
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <switch.h>
#include <sys/stat.h>
#include "screen.h"
#include "share.h"

#define FOLDER "sdmc:/switch/shelf"
#define ADDRESS_FILE FOLDER "/address.txt"
#define MAX_GAMES 2000
#define BATCH 256

typedef struct {
    AccountUid id;
    char name[0x21];
} Person;

static Played games[MAX_GAMES];
static size_t game_count;
static Person people[ACC_USER_LIST_SIZE];
static s32 people_count;
static char address[201];
static bool portuguese;

static const char *say(const char *en, const char *pt) { return portuguese ? pt : en; }

static void read_language(void) {
    u64 code = 0;
    SetLanguage language = SetLanguage_ENUS;
    if (R_FAILED(setInitialize())) return;
    if (R_SUCCEEDED(setGetSystemLanguage(&code)) && R_SUCCEEDED(setMakeLanguage(code, &language))) portuguese = language == SetLanguage_PT || language == SetLanguage_PTBR;
    setExit();
}

static void read_people(void) {
    AccountUid ids[ACC_USER_LIST_SIZE];
    if (R_FAILED(accountListAllUsers(ids, ACC_USER_LIST_SIZE, &people_count))) people_count = 0;
    for (s32 i = 0; i < people_count; i++) {
        AccountProfile profile;
        AccountProfileBase base = {0};
        people[i].id = ids[i];
        if (R_FAILED(accountGetProfile(&profile, ids[i]))) continue;
        if (R_SUCCEEDED(accountProfileGet(&profile, NULL, &base))) snprintf(people[i].name, sizeof people[i].name, "%.32s", base.nickname);
        accountProfileClose(&profile);
    }
}

static void add_game(u64 id) {
    if (!share_is_game(id) || game_count == MAX_GAMES) return;
    for (size_t i = 0; i < game_count; i++)
        if (games[i].id == id) return;
    games[game_count++] = (Played){.id = id};
}

static int by_last_played(const void *a, const void *b) {
    const Played *x = a, *y = b;
    return x->last < y->last ? 1 : x->last > y->last ? -1 : 0;
}

// Every game this person ever played, deleted ones included.
static Result read_games(AccountUid person) {
    static PdmAccountPlayEvent events[BATCH];
    static NsApplicationRecord records[BATCH];
    s32 got = 0;
    Result rc = 0;
    game_count = 0;
    for (s32 at = 0; R_SUCCEEDED(rc = pdmqryQueryAccountPlayEvent(at, person, events, BATCH, &got)) && got > 0; at += got)
        for (s32 i = 0; i < got; i++) add_game((u64)events[i].application_id[0] << 32 | events[i].application_id[1]);
    for (s32 at = 0; R_SUCCEEDED(nsListApplicationRecord(records, BATCH, at, &got)) && got > 0; at += got)
        for (s32 i = 0; i < got; i++) add_game(records[i].application_id);

    size_t kept = 0;
    for (size_t i = 0; i < game_count; i++) {
        PdmPlayStatistics stats = {0};
        if (R_FAILED(pdmqryQueryPlayStatisticsByApplicationIdAndUserAccountId(games[i].id, person, false, &stats))) continue;
        u32 mins = (u32)(stats.playtime / 60000000000ull); // Nanoseconds
        if (mins) games[kept++] = (Played){games[i].id, mins, stats.first_timestamp_user, stats.last_timestamp_user};
    }
    game_count = kept;
    qsort(games, game_count, sizeof games[0], by_last_played);
    return game_count ? 0 : rc;
}

static void tidy_address(char *text) {
    char clean[sizeof address];
    text += strspn(text, " \t\r\n");
    text[strcspn(text, "# \t\r\n")] = 0;
    size_t len = strlen(text);
    while (len && text[len - 1] == '/') text[--len] = 0;
    snprintf(clean, sizeof clean, "%s%.190s", !len || strstr(text, "://") ? "" : "https://", text);
    strcpy(address, clean);
}

static void load_address(void) {
    char text[sizeof address] = "";
    FILE *file = fopen(ADDRESS_FILE, "r");
    if (!file) return;
    text[fread(text, 1, sizeof text - 1, file)] = 0;
    fclose(file);
    tidy_address(text);
}

static void ask_address(void) {
    SwkbdConfig keyboard;
    char text[sizeof address] = "";
    if (R_FAILED(swkbdCreate(&keyboard, 0))) return;
    swkbdConfigMakePresetDefault(&keyboard);
    swkbdConfigSetInitialText(&keyboard, address);
    swkbdConfigSetGuideText(&keyboard, say("shelf's address, like my-shelf.vercel.app", "Endereço do shelf, como meu-shelf.vercel.app"));
    swkbdConfigSetStringLenMax(&keyboard, 180);
    if (R_SUCCEEDED(swkbdShow(&keyboard, text, sizeof text))) {
        tidy_address(text);
        mkdir("sdmc:/switch", 0777);
        mkdir(FOLDER, 0777);
        FILE *file = fopen(ADDRESS_FILE, "w");
        if (file) {
            fputs(address, file);
            fclose(file);
        }
    }
    swkbdClose(&keyboard);
}

int main(void) {
    static char code[SHARE_MAX_CHARS], link[sizeof address + 16], summary[160], who[96], part[96], trouble[96];
    Framebuffer frame;
    PadState pad;
    PlFontData font = {0};
    Result started = accountInitialize(AccountServiceType_System);
    if (R_SUCCEEDED(started)) started = pdmqryInitialize();
    nsInitialize(); // Only adds games with no history left, so the app works without it
    plInitialize(PlServiceType_User);
    read_language();
    load_address();
    padConfigureInput(1, HidNpadStyleSet_NpadStandard);
    padInitializeDefault(&pad);
    framebufferCreate(&frame, nwindowGetDefault(), SCREEN_W, SCREEN_H, PIXEL_FORMAT_RGBA_8888, 2);
    framebufferMakeLinear(&frame);

    bool can_write = R_SUCCEEDED(plGetSharedFontByType(&font, PlSharedFontType_Standard)) && screen_init(font.address);
    s32 person = 0;
    size_t page = 0;
    Result rc = started;
    if (R_SUCCEEDED(started)) {
        read_people();
        if (people_count) rc = read_games(people[0].id);
    }

    int stale = 2; // Both of the screen's buffers need the new picture
    while (can_write && appletMainLoop()) {
        size_t pages = (game_count + GAMES_PER_CODE - 1) / GAMES_PER_CODE;
        padUpdate(&pad);
        u64 down = padGetButtonsDown(&pad);
        if (down & HidNpadButton_Plus) break;
        if (down & HidNpadButton_Y) ask_address(), stale = 2;
        if (down & HidNpadButton_X && people_count > 1) {
            person = (person + 1) % people_count;
            page = 0, stale = 2;
            rc = read_games(people[person].id);
            pages = (game_count + GAMES_PER_CODE - 1) / GAMES_PER_CODE;
        }
        if (down & HidNpadButton_R && page + 1 < pages) page++, stale = 2;
        if (down & HidNpadButton_L && page > 0) page--, stale = 2;
        if (!stale) {
            svcSleepThread(16000000);
            continue;
        }

        Screen screen = {.title = "shelf"};
        int l = 0, k = 0;
        if (game_count) {
            size_t from = page * GAMES_PER_CODE, count = game_count - from > GAMES_PER_CODE ? GAMES_PER_CODE : game_count - from;
            u64 mins = 0;
            for (size_t i = 0; i < game_count; i++) mins += games[i].mins;
            share_encode(games + from, count, code);
            snprintf(link, sizeof link, "%s", *address ? address : "");
            strcat(link, *address ? "/#switch=" : "SHELF:");
            screen.link = link, screen.code = code;
            snprintf(summary, sizeof summary, say("%zu games, %llu hours", "%zu jogos, %llu horas"), game_count, (unsigned long long)(mins / 60));
            screen.lines[l++] = say("In shelf, open Settings, then \"Switch 1 play time\", and scan this code.", "No shelf, abra Ajustes, depois \"Tempo de jogo do Switch 1\", e leia este código.");
            screen.lines[l++] = summary;
            if (pages > 1) {
                snprintf(part, sizeof part, say("Code %zu of %zu. Scan them all.", "Código %zu de %zu. Leia todos."), page + 1, pages);
                screen.lines[l++] = part;
            }
            if (*address) {
                screen.lines[l++] = say("Or point the phone's own camera at it and open the link:", "Ou aponte a câmera do próprio celular e abra o link:");
                screen.lines[l++] = address;
            }
        } else {
            screen.lines[l++] = R_FAILED(rc) ? say("The console did not let shelf read your play times.", "O console não deixou o shelf ler suas horas de jogo.") : say("No play times found for this person.", "Nenhuma hora de jogo encontrada para esta pessoa.");
            if (R_FAILED(rc)) {
                snprintf(trouble, sizeof trouble, say("Error %04d-%04d", "Erro %04d-%04d"), 2000 + R_MODULE(rc), R_DESCRIPTION(rc));
                screen.lines[l++] = trouble;
            }
        }
        if (people_count > 1) {
            snprintf(who, sizeof who, say("X  Change person (%s)", "X  Trocar de pessoa (%s)"), people[person].name);
            screen.keys[k++] = who;
        }
        if (pages > 1) screen.keys[k++] = say("L / R  Other codes", "L / R  Outros códigos");
        screen.keys[k++] = say("Y  Link for the phone's camera", "Y  Link para a câmera do celular");
        screen.keys[k++] = say("+  Leave", "+  Sair");

        u32 stride;
        u32 *pixels = framebufferBegin(&frame, &stride);
        screen_draw(pixels, stride / sizeof *pixels, &screen);
        framebufferEnd(&frame);
        stale--;
    }

    framebufferClose(&frame);
    plExit();
    nsExit();
    pdmqryExit();
    accountExit();
    return 0;
}

// Shows the console's play times as a QR code for shelf, and can also send them over Wi-Fi when configured.
#include <curl/curl.h>
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <switch.h>
#include <sys/stat.h>
#include <time.h>
#include "roots.h"
#include "screen.h"
#include "share.h"

#define FOLDER "sdmc:/switch/shelf"
#define ADDRESS_FILE FOLDER "/address.txt"
#define TOKEN_FILE FOLDER "/token.txt"
#define PROFILE_FILE FOLDER "/profile.txt"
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
static char token[128];
static char locked_profile[0x21];
static char wifi_note[128];
static bool wifi_sent;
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
    if (len >= 4 && strcmp(text + len - 4, "/api") == 0) text[len - 4] = 0;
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

static void load_token(void) {
    char text[sizeof token] = "";
    FILE *file = fopen(TOKEN_FILE, "r");
    if (!file) return;
    text[fread(text, 1, sizeof text - 1, file)] = 0;
    fclose(file);
    char *start = text + strspn(text, " \t\r\n");
    start[strcspn(start, " \t\r\n")] = 0;
    snprintf(token, sizeof token, "%s", start);
}

static void load_profile(void) {
    char text[sizeof locked_profile + 16] = "";
    FILE *file = fopen(PROFILE_FILE, "r");
    if (!file) return;
    text[fread(text, 1, sizeof text - 1, file)] = 0;
    fclose(file);
    char *start = text + strspn(text, " \t\r\n");
    start[strcspn(start, "\r\n")] = 0;
    size_t len = strlen(start);
    while (len && (start[len - 1] == ' ' || start[len - 1] == '\t')) start[--len] = 0;
    snprintf(locked_profile, sizeof locked_profile, "%s", start);
}

static bool can_sync_person(s32 idx) {
    if (!*locked_profile) return true;
    return idx >= 0 && idx < people_count && strcasecmp(people[idx].name, locked_profile) == 0;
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

static bool is_online(void) {
    NifmInternetConnectionType type = NifmInternetConnectionType_WiFi;
    u32 strength = 0;
    NifmInternetConnectionStatus status = NifmInternetConnectionStatus_ConnectingUnknown1;
    if (R_FAILED(nifmInitialize(NifmServiceType_User))) return false;
    Result rc = nifmGetInternetConnectionStatus(&type, &strength, &status);
    nifmExit();
    return R_SUCCEEDED(rc) && status == NifmInternetConnectionStatus_Connected;
}

typedef struct {
    char data[256];
    size_t len;
} Reply;

static size_t take_reply(void *ptr, size_t size, size_t nmemb, void *userdata) {
    Reply *reply = userdata;
    size_t total = size * nmemb;
    size_t room = sizeof reply->data - 1 - reply->len;
    size_t copy = total < room ? total : room;
    if (copy) {
        memcpy(reply->data + reply->len, ptr, copy);
        reply->len += copy;
        reply->data[reply->len] = 0;
    }
    return total;
}

static CURLcode perform_post(const char *url, const char *auth, const char *body, const char *ca_file, Reply *reply, long *http, char *errbuf) {
    CURL *curl = curl_easy_init();
    if (!curl) return CURLE_FAILED_INIT;
    reply->len = 0;
    reply->data[0] = 0;
    errbuf[0] = 0;
    *http = 0;
    struct curl_slist *headers = NULL;
    headers = curl_slist_append(headers, "Content-Type: application/json");
    headers = curl_slist_append(headers, auth);
    curl_easy_setopt(curl, CURLOPT_URL, url);
    if (ca_file) curl_easy_setopt(curl, CURLOPT_CAINFO, ca_file);
    curl_easy_setopt(curl, CURLOPT_ERRORBUFFER, errbuf);
    curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
    curl_easy_setopt(curl, CURLOPT_POSTFIELDS, body);
    curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, take_reply);
    curl_easy_setopt(curl, CURLOPT_WRITEDATA, reply);
    curl_easy_setopt(curl, CURLOPT_CONNECTTIMEOUT, 8L);
    curl_easy_setopt(curl, CURLOPT_TIMEOUT, 15L);
    CURLcode res = curl_easy_perform(curl);
    curl_easy_getinfo(curl, CURLINFO_RESPONSE_CODE, http);
    curl_slist_free_all(headers);
    curl_easy_cleanup(curl);
    return res;
}

static void net_clock_date(char *out, size_t cap) {
    out[0] = 0;
    u64 ts = 0;
    if (R_SUCCEEDED(timeInitialize())) {
        if (R_SUCCEEDED(timeGetCurrentTime(TimeType_NetworkSystemClock, &ts))) {
            time_t t = (time_t)ts;
            struct tm *tm = gmtime(&t);
            if (tm) strftime(out, cap, "%Y-%m-%d", tm);
        }
        timeExit();
    }
}

static void send_wifi(void) {
    if (!game_count) return;
    if (!*address || !*token) {
        snprintf(wifi_note, sizeof wifi_note, "%s", say("Set address (Y) and token.txt on SD.", "Defina o endereço (Y) e token.txt no cartão."));
        return;
    }
    if (!is_online()) {
        snprintf(wifi_note, sizeof wifi_note, "%s", say("No Wi-Fi — scan the QR code.", "Sem Wi-Fi — use o código QR."));
        return;
    }
    size_t pages = (game_count + GAMES_PER_CODE - 1) / GAMES_PER_CODE;
    size_t cap = 32 + pages * (SHARE_MAX_CHARS + 4);
    char *body = malloc(cap);
    if (!body) return;
    size_t pos = (size_t)snprintf(body, cap, "{\"codes\":[");
    static char page_code[SHARE_MAX_CHARS];
    for (size_t p = 0; p < pages; p++) {
        size_t from = p * GAMES_PER_CODE;
        size_t count = game_count - from > GAMES_PER_CODE ? GAMES_PER_CODE : game_count - from;
        share_encode(games + from, count, page_code);
        pos += (size_t)snprintf(body + pos, cap - pos, "%s\"%s\"", p ? "," : "", page_code);
    }
    snprintf(body + pos, cap - pos, "]}");

    if (R_FAILED(socketInitializeDefault())) {
        free(body);
        snprintf(wifi_note, sizeof wifi_note, "%s", say("Network unavailable.", "Rede indisponível."));
        return;
    }
    curl_global_init(CURL_GLOBAL_DEFAULT);
    long http = 0;
    Reply reply = {.len = 0};
    char errbuf[CURL_ERROR_SIZE] = "";
    char url[sizeof address + 24], auth[sizeof token + 32];
    snprintf(url, sizeof url, "%s/api/switch", address);
    snprintf(auth, sizeof auth, "Authorization: Bearer %s", token);
    const char *ca_file = FOLDER "/cacert.pem";
    mkdir("sdmc:/switch", 0777);
    mkdir(FOLDER, 0777);
    FILE *cf = fopen(ca_file, "wb");
    if (cf) {
        fwrite(ROOT_CA_PEM, 1, sizeof(ROOT_CA_PEM) - 1, cf);
        fclose(cf);
    }
    CURLcode res = perform_post(url, auth, body, NULL, &reply, &http, errbuf);
    if (res == CURLE_PEER_FAILED_VERIFICATION) {
        res = perform_post(url, auth, body, ca_file, &reply, &http, errbuf);
    }
    curl_global_cleanup();
    socketExit();
    free(body);

    if (res == CURLE_OK && http == 200) {
        wifi_sent = true;
        int updated = -1;
        const char *u = strstr(reply.data, "\"updated\":");
        if (u) updated = atoi(u + 10);
        if (updated == 0) snprintf(wifi_note, sizeof wifi_note, "%s", say("Already up to date.", "Já estava em dia."));
        else snprintf(wifi_note, sizeof wifi_note, "%s", say("Sent to shelf.", "Enviado para o shelf."));
    } else if (res == CURLE_OK && http == 401) {
        snprintf(wifi_note, sizeof wifi_note, "%s", say("Key rejected (check token.txt).", "Chave recusada (confira token.txt)."));
    } else if (res == CURLE_OK) {
        snprintf(wifi_note, sizeof wifi_note, say("Server returned %ld.", "Erro %ld no servidor."), http);
    } else if (res == CURLE_PEER_FAILED_VERIFICATION) {
        char dt[24] = "";
        net_clock_date(dt, sizeof dt);
        if (*dt) snprintf(wifi_note, sizeof wifi_note, say("Error 60 (net clock: %s)", "Erro 60 (relógio rede: %s)"), dt);
        else snprintf(wifi_note, sizeof wifi_note, "%s", say("Error 60 (TLS verify failed).", "Erro 60 (falha de certificado)."));
    } else if (*errbuf) {
        snprintf(wifi_note, sizeof wifi_note, say("Error %d: %.64s", "Erro %d: %.64s"), (int)res, errbuf);
    } else {
        snprintf(wifi_note, sizeof wifi_note, say("Could not reach shelf (%d).", "Sem conexão com o shelf (%d)."), (int)res);
    }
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
    load_token();
    load_profile();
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
        if (*locked_profile) {
            for (s32 i = 1; i < people_count; i++) {
                if (strcasecmp(people[i].name, locked_profile) == 0) {
                    Person chosen = people[i];
                    memmove(&people[1], &people[0], (size_t)i * sizeof people[0]);
                    people[0] = chosen;
                    break;
                }
            }
        }
        if (people_count) rc = read_games(people[0].id);
    }
    bool auto_allowed = can_sync_person(person) && (*locked_profile || people_count <= 1);
    bool pending_send = game_count && *address && *token && is_online() && auto_allowed;
    if (pending_send) snprintf(wifi_note, sizeof wifi_note, "%s", say("Sending...", "Enviando..."));
    else if (*locked_profile && !can_sync_person(person))
        snprintf(wifi_note, sizeof wifi_note, say("Profile \"%s\" not found.", "Perfil \"%s\" não encontrado."), locked_profile);
    else if (!*locked_profile && people_count > 1 && *address && *token)
        snprintf(wifi_note, sizeof wifi_note, "%s", say("Add profile.txt or press A to send.", "Crie profile.txt ou aperte A para enviar."));

    int stale = 2; // Both of the screen's buffers need the new picture
    while (can_write && appletMainLoop()) {
        size_t pages = (game_count + GAMES_PER_CODE - 1) / GAMES_PER_CODE;
        padUpdate(&pad);
        u64 down = padGetButtonsDown(&pad);
        if (down & HidNpadButton_Plus) break;
        if (down & HidNpadButton_A && can_sync_person(person)) {
            snprintf(wifi_note, sizeof wifi_note, "%s", say("Sending...", "Enviando..."));
            pending_send = true;
            stale = 2;
        }
        if (down & HidNpadButton_Y) ask_address(), wifi_sent = false, stale = 2;
        if (down & HidNpadButton_X && people_count > 1) {
            person = (person + 1) % people_count;
            page = 0, wifi_note[0] = 0, wifi_sent = false, stale = 2;
            rc = read_games(people[person].id);
            pages = (game_count + GAMES_PER_CODE - 1) / GAMES_PER_CODE;
            if (*locked_profile && !can_sync_person(person))
                snprintf(wifi_note, sizeof wifi_note, say("Locked to %s (profile.txt).", "Travado em %s (profile.txt)."), locked_profile);
        }
        if (down & HidNpadButton_R && page + 1 < pages) page++, stale = 2;
        if (down & HidNpadButton_L && page > 0) page--, stale = 2;
        if (!stale && pending_send) {
            pending_send = false;
            send_wifi();
            stale = 2;
        }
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
            snprintf(summary, sizeof summary, say("%zu games · %llu hours", "%zu jogos · %llu horas"), game_count, (unsigned long long)(mins / 60));
            screen.lines[l++] = say("In shelf, open Settings, then \"Switch 1 play time\", and scan this code.", "No shelf, abra Ajustes, depois \"Tempo de jogo do Switch 1\", e leia este código.");
            if (pages > 1) {
                snprintf(part, sizeof part, say("Code %zu of %zu. Scan them all.", "Código %zu de %zu. Leia todos."), page + 1, pages);
                screen.lines[l++] = part;
            }
            screen.note_head = summary;
            screen.note_body = *wifi_note ? wifi_note : say("Press A to send, or scan the QR code.", "Aperte A para enviar ou leia o código QR.");
        } else {
            screen.lines[l++] = R_FAILED(rc) ? say("The console did not let shelf read your play times.", "O console não deixou o shelf ler suas horas de jogo.") : say("No play times found for this person.", "Nenhuma hora de jogo encontrada para esta pessoa.");
            if (R_FAILED(rc)) {
                snprintf(trouble, sizeof trouble, say("Error %04d-%04d", "Erro %04d-%04d"), 2000 + R_MODULE(rc), R_DESCRIPTION(rc));
                screen.lines[l++] = trouble;
            }
        }
        if (game_count && !wifi_sent && can_sync_person(person)) screen.keys[k++] = say("A  Send over Wi-Fi", "A  Enviar pelo Wi-Fi");
        if (people_count > 1) {
            snprintf(who, sizeof who, say("X  Change person (%s)", "X  Trocar de pessoa (%s)"), people[person].name);
            screen.keys[k++] = who;
        }
        if (pages > 1) screen.keys[k++] = say("L / R  Other codes", "L / R  Outros códigos");
        if (!*address) screen.keys[k++] = say("Y  Address", "Y  Endereço");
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

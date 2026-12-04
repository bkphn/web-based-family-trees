export const SCHEMA = `
CREATE TABLE IF NOT EXISTS zdjecia (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    nazwa_zdj  TEXT NOT NULL,
    mime       TEXT,
    plik       BLOB NOT NULL
);

CREATE TABLE IF NOT EXISTS osoby (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    imie             TEXT NOT NULL,
    nazwisko         TEXT,
    nazwisko_rodowe  TEXT,
    data_start       TEXT,
    data_stop        TEXT,
    plec             TEXT CHECK (plec IN ('male','female','other')),
    id_zdj           INTEGER REFERENCES zdjecia(id) ON DELETE SET NULL
);

-- pozycja osoby na płótnie drzewa (1:1 z osobą, klucz główny = id osoby)
CREATE TABLE IF NOT EXISTS pozycje_osob (
    id_osoby  INTEGER PRIMARY KEY REFERENCES osoby(id) ON DELETE CASCADE,
    x         REAL NOT NULL DEFAULT 150,
    y         REAL NOT NULL DEFAULT 150,
    pinned    INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0,1))
);

CREATE TABLE IF NOT EXISTS notatki (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tresc_notatki TEXT NOT NULL,
    id_os         INTEGER NOT NULL REFERENCES osoby(id) ON DELETE CASCADE,
    pinned        INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0,1))
);

-- STRZALKI = kształt grotu (słownik nieedytowalny)
CREATE TABLE IF NOT EXISTS strzalki (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    nazwa TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS typy_relacji (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    nazwa        TEXT NOT NULL,
    kolor        TEXT NOT NULL DEFAULT '#888888',
    styl_linii   TEXT NOT NULL DEFAULT 'solid' CHECK (styl_linii IN ('solid','dashed','dotted')),
    kierunkowa   INTEGER NOT NULL DEFAULT 0 CHECK (kierunkowa IN (0,1)),
    id_strzalki  INTEGER NOT NULL DEFAULT 1 REFERENCES strzalki(id)
);

CREATE TABLE IF NOT EXISTS grupy (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nazwa_grupy TEXT NOT NULL,
    opis_grupy  TEXT,
    kolor       TEXT NOT NULL DEFAULT '#cccccc'
);

-- Każdy koniec relacji to DOKŁADNIE jedno z: osoba albo grupa.
-- Dzięki osobnym kolumnom mamy prawdziwe klucze obce i kaskadowe usuwanie.
CREATE TABLE IF NOT EXISTS relacje (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    id_osoby_od    INTEGER REFERENCES osoby(id) ON DELETE CASCADE,
    id_grupy_od    INTEGER REFERENCES grupy(id) ON DELETE CASCADE,
    id_osoby_do    INTEGER REFERENCES osoby(id) ON DELETE CASCADE,
    id_grupy_do    INTEGER REFERENCES grupy(id) ON DELETE CASCADE,
    id_typu        INTEGER NOT NULL REFERENCES typy_relacji(id) ON DELETE CASCADE,
    CHECK ((id_osoby_od IS NULL) <> (id_grupy_od IS NULL)),
    CHECK ((id_osoby_do IS NULL) <> (id_grupy_do IS NULL))
);

CREATE TABLE IF NOT EXISTS os_grupa (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    id_os       INTEGER NOT NULL REFERENCES osoby(id) ON DELETE CASCADE,
    id_grupy    INTEGER NOT NULL REFERENCES grupy(id) ON DELETE CASCADE,
    stanowisko  TEXT
);

CREATE TABLE IF NOT EXISTS os_zdj (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    id_zdj    INTEGER NOT NULL REFERENCES zdjecia(id) ON DELETE CASCADE,
    id_os     INTEGER NOT NULL REFERENCES osoby(id) ON DELETE CASCADE,
    opis_zdj  TEXT,
    pinned    INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0,1))
);

CREATE INDEX IF NOT EXISTS idx_notatki_os        ON notatki(id_os);
CREATE INDEX IF NOT EXISTS idx_relacje_osoba_od  ON relacje(id_osoby_od);
CREATE INDEX IF NOT EXISTS idx_relacje_osoba_do  ON relacje(id_osoby_do);
CREATE INDEX IF NOT EXISTS idx_relacje_grupa_od  ON relacje(id_grupy_od);
CREATE INDEX IF NOT EXISTS idx_relacje_grupa_do  ON relacje(id_grupy_do);
CREATE INDEX IF NOT EXISTS idx_os_grupa_os       ON os_grupa(id_os);
CREATE INDEX IF NOT EXISTS idx_os_grupa_grupa    ON os_grupa(id_grupy);
CREATE INDEX IF NOT EXISTS idx_os_zdj_os         ON os_zdj(id_os);

-- STRZALKI są nieedytowalne: wypełniane raz, w aplikacji nie ma UI do zmian
INSERT OR IGNORE INTO strzalki (id, nazwa) VALUES
    (1, 'brak'),
    (2, 'trojkat'),
    (3, 'otwarta'),
    (4, 'romb'),
    (5, 'kolo');
`;
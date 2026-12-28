CREATE TABLE IF NOT EXISTS papers (
  n INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, title TEXT NOT NULL, authors TEXT NOT NULL, year INTEGER, venue TEXT NOT NULL,
  schools TEXT NOT NULL, field TEXT NOT NULL, topic TEXT NOT NULL, free INTEGER NOT NULL, retracted INTEGER NOT NULL, raw TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS papers_year ON papers (year DESC, title);
CREATE VIRTUAL TABLE IF NOT EXISTS papers_fts USING fts5 (title, authors, venue, topic, content='papers', content_rowid='n', tokenize="porter unicode61 remove_diacritics 2");
CREATE TRIGGER IF NOT EXISTS papers_ai AFTER INSERT ON papers BEGIN INSERT INTO papers_fts (rowid, title, authors, venue, topic) VALUES (new.n, new.title, new.authors, new.venue, new.topic); END;
CREATE TRIGGER IF NOT EXISTS papers_ad AFTER DELETE ON papers BEGIN INSERT INTO papers_fts (papers_fts, rowid, title, authors, venue, topic) VALUES ('delete', old.n, old.title, old.authors, old.venue, old.topic); END;
CREATE TRIGGER IF NOT EXISTS papers_au AFTER UPDATE ON papers BEGIN INSERT INTO papers_fts (papers_fts, rowid, title, authors, venue, topic) VALUES ('delete', old.n, old.title, old.authors, old.venue, old.topic); INSERT INTO papers_fts (rowid, title, authors, venue, topic) VALUES (new.n, new.title, new.authors, new.venue, new.topic); END;
CREATE TABLE IF NOT EXISTS reports (part TEXT NOT NULL, paper TEXT NOT NULL, kind TEXT NOT NULL, model TEXT NOT NULL, result TEXT NOT NULL, score INTEGER, random INTEGER NOT NULL, date TEXT NOT NULL, raw TEXT NOT NULL, PRIMARY KEY (paper, kind, model));
CREATE INDEX IF NOT EXISTS reports_part ON reports (part);
CREATE TABLE IF NOT EXISTS inbox (id INTEGER PRIMARY KEY, paper TEXT NOT NULL, kind TEXT NOT NULL, model TEXT NOT NULL, raw TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'new', at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (paper, kind, model));
CREATE TABLE IF NOT EXISTS files (path TEXT PRIMARY KEY, sha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS inbox_state ON inbox (state);
CREATE INDEX IF NOT EXISTS reports_kind ON reports (kind, random);

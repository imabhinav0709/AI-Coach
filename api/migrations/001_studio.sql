CREATE TABLE IF NOT EXISTS owners (
	id VARCHAR NOT NULL, 
	email VARCHAR, 
	password VARCHAR, 
	zone VARCHAR, 
	locale VARCHAR, 
	created FLOAT, 
	PRIMARY KEY (id), 
	UNIQUE (email)
);

CREATE TABLE IF NOT EXISTS pending_audio_deletions (
	name VARCHAR NOT NULL, 
	PRIMARY KEY (name)
);

CREATE TABLE IF NOT EXISTS rate_limits (
	key VARCHAR NOT NULL, 
	count INTEGER, 
	expires FLOAT, 
	PRIMARY KEY (key)
);

CREATE TABLE IF NOT EXISTS attempts (
	id VARCHAR NOT NULL, 
	owner VARCHAR, 
	series VARCHAR, 
	created FLOAT, 
	setup JSON NOT NULL, 
	state VARCHAR, 
	audio VARCHAR, 
	consent FLOAT, 
	keep INTEGER, 
	error VARCHAR, 
	report JSON, 
	lease VARCHAR, 
	started FLOAT, 
	complaint VARCHAR, 
	PRIMARY KEY (id), 
	FOREIGN KEY(owner) REFERENCES owners (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_attempts_owner ON attempts (owner);

CREATE INDEX IF NOT EXISTS ix_attempts_series ON attempts (series);

CREATE INDEX IF NOT EXISTS ix_attempts_state ON attempts (state);

CREATE TABLE IF NOT EXISTS sessions (
	token VARCHAR NOT NULL, 
	owner VARCHAR, 
	expires FLOAT NOT NULL, 
	PRIMARY KEY (token), 
	FOREIGN KEY(owner) REFERENCES owners (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_sessions_owner ON sessions (owner);

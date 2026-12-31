// Unit and integration tests use PGlite. Without a URL, nothing can reach a real database by accident.
delete process.env.DATABASE_URL;

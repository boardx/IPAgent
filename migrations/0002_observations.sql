-- Keep a source history without recording user briefs or search results.
CREATE TABLE observations (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, tech_id TEXT NOT NULL, title TEXT NOT NULL,
  action TEXT NOT NULL, observed TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX by_observation ON observations(observed);
CREATE TRIGGER tech_added AFTER INSERT ON catalog
  WHEN (SELECT COUNT(checked) FROM syncs)=24
BEGIN
  INSERT INTO observations(tech_id,title,action)
  VALUES(new.id,json_extract(new.doc,'$.title'),'added');
END;
CREATE TRIGGER tech_edited AFTER UPDATE OF doc ON catalog
  WHEN new.doc<>old.doc
BEGIN
  INSERT INTO observations(tech_id,title,action)
  VALUES(new.id,json_extract(new.doc,'$.title'),'edited');
END;
CREATE TRIGGER tech_removed AFTER DELETE ON catalog
BEGIN
  INSERT INTO observations(tech_id,title,action)
  VALUES(old.id,json_extract(old.doc,'$.title'),'removed');
END;

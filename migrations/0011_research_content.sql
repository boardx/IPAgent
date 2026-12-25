-- Editorial content only. Customer quotes and orders have separate lifecycles.
CREATE TABLE IF NOT EXISTS research_content (
  release TEXT NOT NULL,
  name TEXT NOT NULL CHECK(name IN ('project:luggage','project:cup','project:solar',
    'project:battery','project:torque','guidance','legacy:battery','legacy:torque')),
  body TEXT NOT NULL CHECK(json_valid(body)),
  sha256 TEXT NOT NULL CHECK(length(sha256)=64),
  PRIMARY KEY(release,name)
) WITHOUT ROWID;

# Patent evidence workspace

Open [the workspace](https://ipagent.boardx.workers.dev/evidence/?lang=en) or [the luggage example](https://ipagent.boardx.workers.dev/evidence/?case=luggage&lang=zh). The other worked cases use `cup` and `solar`. Loading an example populates three public records, review notes and a proposed test. Importing a valid file replaces the example. Download edited notes first.

## From results to an experiment

1. Run a public search. Use a source’s permitted export or paste publication numbers. This page does not query a vendor, log in or retrieve full texts.
2. Select up to three documents. Open the publication number in a new tab to verify the original publication. Note the claim, paragraph or figure that supports the observation.
3. Compare the source-linked terms for two or three selections. If you imported IDs alone, enter published titles and expand **Review or add abstract**. Check whether shared wording describes the same function and whether differently named components work alike.
4. Give related designs the same mechanism tag and choose **Group by mechanism**. Separate what you read from your interpretation. Record one unresolved question per design.
5. Under **Design a controlled test**, specify a control, single change, fixed conditions, trial count, metric and decision threshold. Click **Append to experiment notes** to add the plan after existing notes. Builder fields remain temporary until you append. You can edit the resulting text before downloading.
6. Download a script-free offline HTML brief for selected records or the entire CSV matrix. The CSV puts the shared question and experiment on its first data row. Reopen it in an empty workspace to restore the project. Appending records preserves the current project and skips duplicates.

The in-browser comparison uses the first 12,000 characters of each title and abstract. It normalizes case and Unicode, filters common words and ranks literal terms and adjacent word pairs. The Chinese tokenizer uses browser segmentation with a two-character fallback, so suggestions may differ by browser. A shared term appears in at least two selections. A single-source term appears in one selection within the available text. Results are selective, omit unrecognized words and do not translate, assess claims or establish novelty. A missing term may reflect incomplete text or other terminology. The comparison does not read research notes or send any analytics.

## Accepted inputs

Use UTF-8 with optional BOM, one ID per line or a table with a header. Commas, semicolons and tabs are supported as separators. Quote cells containing delimiters or line breaks and escape literal double quotes by doubling them. A file can contain up to 3 MiB and 250 columns. The workspace accepts up to 1,000 publications. Reduce large files to the needed columns first. A very large edited matrix can exceed the input limit.

```csv
Publication Number,Title,Applicant,Priority Date,Publication Date,Family ID
US7195322B2,Vibration-proof wheels for wheeled luggage,Chaw Khong Technology Co Ltd,2003-08-04,2007-03-27,34324491
EP2590531A1,"Lenkrolle für Koffer, Gepäckstücke, Transportbehälter od.dgl.",Sudhaus GmbH and Co KG,2010-07-09,2013-05-15,44486908
```

- [Google Patents results help](https://support.google.com/faqs/answer/7049588?hl=en) provides search context. The importer recognizes common exports with `id`, `title`, `assignee`, `priority date` and `publication date`, including files with a search URL above the header.
- [The Lens field definitions](https://support.lens.org/knowledge-base/patent-field-definition/) describe identifiers such as `EP_0227762_B1_19900411`. Use `Document Identifier`, `Publication Number` or `Jurisdiction` with `Doc Number` and `Kind`. A Lens ID alone is insufficient.
- Chinese column examples include `公开（公告）号`, `标题`, `申请人` and `优先权日`. Rename unfamiliar fields before import. Unmapped columns are ignored.

Only the normalized publication ID is deduplicated. Keep kind codes to distinguish publication stages. Formatting checks cannot establish existence. Family counts use explicit scheme and identifier pairs, with the family column heading as the fallback scheme. Identically named columns from different providers can have incompatible meanings. Add a provider-specific `Family scheme` column when combining them. Dates, title matches and similar mechanisms never establish a family.

## Privacy and measurement

Use public material only. Edits are held in browser memory. Leaving the page can discard unsaved work. Opening an external document sends its ID to Google Patents. Downloaded files contain the notes in plain text. Check them before sharing. Potential spreadsheet formulas are prefixed with an apostrophe.

A valid new non-example import can send `ip_import`. A download with two or more non-example records containing both source locator and mechanism notes can send `ip_matrix`. These measure actions, not unique users or completed experiments. Known case IDs are excluded. DNT and GPC suppress both events. Only the event name goes in the POST body. Server-side rate limiting still receives normal request metadata.

After a qualifying download, an optional feedback panel can ask about action taken and pricing preferences. Clicking a choice sends only its fixed event code. DNT and GPC suppress the panel. Pricing choices are survey responses and create no purchase or charge.

Run `node --test test/intake.test.mjs` to check parsing, grouping, deduplication, safe exports and example exclusions.

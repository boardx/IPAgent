# Patent consultation planner

The bilingual tool at [/protect/](https://ipagent.boardx.workers.dev/protect/) prepares a discussion with a professional. It does not assess novelty, infringement, filing eligibility, legal status or individual dates. Localized choices map to checklists in `public/protect/plan.js`. Each legal background item cites an official source in the visible brief and the text export.

## Sources and boundaries

- [WIPO patent FAQ](https://www.wipo.int/en/web/patents/faq_patents) covers territorial rights, disclosure, novelty and variable disclosure exceptions. The planner assumes no grace period.
- [WIPO PCT FAQ](https://www.wipo.int/en/web/pct-system/faqs/faqs) explains national, regional, priority and international routes, international publication and examination by individual offices. The general 12-month patent priority explanation never supplies a project deadline. [Office-specific PCT limits](https://www.wipo.int/en/web/pct-system/texts/time_limits) require case-specific review.
- [WIPO national security considerations](https://www.wipo.int/en/web/pct-system/texts/nat_sec) points to restrictions involving locations, nationality, residence and subject matter. The tool flags the need for review even when no location is selected.
- [China Patent Law, Article 19](https://www.cnipa.gov.cn/art/2020/11/23/art_524_171347.html) and [Implementing Regulations, Article 8](https://www.cnipa.gov.cn/art/2023/12/21/art_3317_189352.html) address confidentiality review of inventions and utility models completed in China. [USPTO licensing and review](https://www.uspto.gov/patents/invention-secrecy) explains US foreign filing review. These prompts use where the work happened, independently of sales and manufacturing.
- [EPO application guide](https://www.epo.org/en/new-to-patents/how-to-apply-for-a-patent) covers European filing and post-grant choices. Europe is a planning region. Ask which countries are intended. [JPO application FAQ](https://www.jpo.go.jp/e/faq/yokuaru/apply.html) supports asking about local representation.
- [WIPO trade secrets](https://www.wipo.int/en/web/trade-secrets) covers confidentiality measures and independent development or reverse engineering.

## Data flow and maintenance

The form uses fixed choices only. No drafting, free text, attachments, third-party referrals or automatic transmissions to professional directories. The language switch retains choices in memory and only writes the language to the URL. Changes clear stale results. Text files are created locally, and printing invokes the browser. Keep exports private. Generation and download can post only the event name to the site's event endpoint, respecting GPC and DNT.

Market prompts, ownership questions and budget comparisons are planning aids. Markets have no algorithmic legal ranking. Update both languages and verify official links whenever rules or routing change. Run `node --test test/protect.test.mjs` after changes.

# Finding a patent professional

Reviewed on 2026-12-25 UTC. The bilingual [directory guide](https://ipagent.boardx.workers.dev/experts/) matches a task to a professional role and a jurisdiction to a directory. It does not verify individuals, rank firms, collect referrals or transmit enquiries. The service-specific questions are prompts for the customer to discuss with a qualified professional.

| Market | Public starting point and limits |
| --- | --- |
| Mainland China | [CNIPA agency management portal](https://dlgl.cnipa.gov.cn/). The [CNIPA public service guide](https://ggfw.cnipa.gov.cn/portal/helper/zhinan.pdf#page=113) documents the agency and practitioner disclosure tools. The portal address was checked against the published guide. An interactive search could not be verified from this environment. |
| United States | [USPTO OED practitioner search](https://oedci.uspto.gov/OEDCI/practitionerSearchList). The [USPTO guide](https://www.uspto.gov/learning-and-resources/patent-and-trademark-practitioners/finding-patent-practitioner) explains registration categories and practice limits. Verify state bar status separately for legal work. |
| Europe | [EPO representative database and national directories](https://www.epo.org/en/service-support/useful-links/attorneys). Check country-specific authority separately. For legal services in the EU, consult [European e-Justice](https://e-justice.europa.eu/topics/find-legal-professional/lawyers_en). |
| Japan | [JPAA English search](https://www.benrishi-navi.com/english/english1.php) covers participating practitioners and firms. The [JPAA navigation guide](https://www.jpaa.or.jp/discoveripjapan/pdf/JPAA_NavigationSystem.pdf) describes finding candidates. A missing result is inconclusive. |
| South Korea | [Korean Patent Attorneys Association directory](https://reg.kpaa.or.kr/kpaa/ptatnInfoSearchHeader.do) supports name, office and technical field in Korean. Cross-check the [member lookup](https://www.kpaa.or.kr/guest/memberSearchList.do) and confirm current status. |
| United Kingdom | [IPReg register](https://ipreg.org.uk/register). Verify the responsible individual and select the patent profession. |
| Canada | [CPATA Find an Agent](https://cpata-cabamc.ca/en/public-resources/find-an-agent/) links to the licensing register. Check current licence status and scope. |
| Australia and New Zealand | [Trans-Tasman IP Attorneys Board search](https://www.ttipattorney.gov.au/for-clients/how-to-engage-an-attorney/find-an-ip-attorney-or-firm). Confirm which jurisdictions and services are in the quote. |

## Operating limits

- Patent directories provide leads. For freedom-to-operate opinions and licensing contracts, independently check the responsible lawyer’s authority in each applicable jurisdiction, including any local counsel needed.
- No substantive invention details are requested. The initial enquiry asks about conflicts, confidentiality, credentials, secure channels and terms before engagement. No deadline monitoring, instruction to act, legal opinion or filing is included.
- The two quotes are compared locally in one currency. Blank or invalid entries prevent a total. Zero means confirmed zero or included elsewhere. Verify exclusions, variable costs and review periods before treating any totals as comparable.
- An external directory opens only on deliberate navigation, with referrer suppressed. The only anonymous counters are `ip_directory` for a directory click and `ip_brief` for successful clipboard writing or a triggered file download. A browser cannot confirm that the user retained a file. Both counters respect Do Not Track and Global Privacy Control. Neither indicates a professional was contacted or retained.

Run `node --test test/experts.test.mjs` after changes. Recheck destination ownership and limitations when updating a directory.

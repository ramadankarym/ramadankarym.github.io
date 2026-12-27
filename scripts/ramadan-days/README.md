# Ramadan days

This series has 60 numbered readings, six per theme. Arabic is primary; English pages translate the theme, action and navigation while showing the original Arabic verse or hadith. The editorial action is a suggestion, not a ruling or a prescribed observance of the date.

- `content.json` is the source of the two static copies. Each item links to the Dar al-Ifta page that cites it. The source link is the religious reference. For a cited verse, the written text is the complete verse from the site's existing Tanzil Uthmani files, even when Dar al-Ifta quotes only part of it. Hadith excerpts are labeled.
- `calendar.json` is the schedule. The first date is confirmed by the Egyptian moon-sighting announcement. The last assumed day of Rajab and the Sha'ban dates remain provisional. After each announcement, update the applicable dates and status here and check that the homepage countdown uses the same Ramadan target. The numbered URLs remain stable even if fewer than 60 calendar days fall before Ramadan. Any extra reading is labeled as a closing reading and has no dates assigned.
- `page-register.csv` lists the two paths, date labels and official source for each reading.
- Run `python3 scripts/ramadan-days/build.py` from the repo root to regenerate both indexes, the 120 reading pages, their entries in the existing sitemap, and the register. No build step runs on GitHub Pages. The current countdown uses the existing `countdown-core.js`; the date shown above it is the reading's date, not the time the page was opened.

**قبل ما تشغّل `build.py`:** المولّد بيعيد ترتيب `sitemap.xml` (نفس اللينكات بترتيب مختلف)، فلو شغّلته من غير ما تحتاجه هتلاقي diff بحوالي ٥٥٠ سطر مضلّل. شغّله وقت ما تكون بتغيّر محتوى الأيام فعلًا، واقرأ الـdiff على `days/` و`en/days/` مش على السايت ماب.

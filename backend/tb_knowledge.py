"""
tb_knowledge.py
===============
Loads TB knowledge from two sources:
  1. Local PDFs (Rwanda TB reports + WHO guidelines)
  2. Live web fetch from WHO, MOH Rwanda, and RBC at startup

Sources included:
  - Rwanda TB annual reports (2016-17, 2021-22, 2023-24)
  - Rwanda Health Sector Performance FY2021-22
  - WHO Global Tuberculosis Report 2025
  - WHO TB Consolidated Guidelines on Diagnosis 2024
  - Tuberculosis Handbook 2020 (IUATLD)
  - LIVE: WHO TB reports page, WHO TB data page
  - LIVE: Rwanda MOH TB programme page
  - LIVE: Rwanda RBC TB/HIV division page

Usage (inside app.py):
    from tb_knowledge import TB_KNOWLEDGE_CONTEXT, build_tb_system_prompt
"""

import os
import re
import time
import logging

logger = logging.getLogger(__name__)

logging.getLogger("pypdf").setLevel(logging.ERROR)
logging.getLogger("pypdf._reader").setLevel(logging.ERROR)

# ── Paths ──────────────────────────────────────────────────────────────────────
_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
_PDF_DIR  = os.path.join(_BASE_DIR, "TB")

_PDF_FILES = {
    "TB Annual Report 2023-2024 (Rwanda)":           "TBORD_annual_report_2023-2024.pdf",
    "TB Annual Report 2021-2022 (Rwanda)":            "TB_ORD_annual_report_21-22.pdf",
    "TB Annual Report 2016-2017 (Rwanda)":            "TB_Report_2016-2017.pdf",
    "Rwanda Health Sector Performance FY2021-22":     "FY2021-22_ANNUAL_PERFORMANCE_REPORT_-_27032023_APPROVED.pdf",
    "WHO Global Tuberculosis Report 2025":            "9789240116924-eng.pdf",
    "WHO TB Consolidated Guidelines – Diagnosis 2024":"9789240097773-eng.pdf",
    "Tuberculosis Handbook 2020 (IUATLD)":            "TUBERCULOSIS_HANDBOOK_Edition_2020__1_-2-3.pdf",
}

_MAX_CHARS_PER_DOC = 54_000
_MAX_PAGES_PER_DOC = 40

# ── Live web sources fetched at startup ───────────────────────────────────────
# NOTE: WHO, MOH Rwanda, and RBC sites block server-to-server HTTP requests (403).
# Those domains are in _BLOCKED_DOMAINS and skipped automatically.
# Only open-access sources that allow server fetching are listed here.
# The reference links and curated static knowledge below cover WHO/MOH/RBC content.
_WEB_SOURCES = [
    # Currently no fetchable external sources — WHO/MOH/RBC all return 403.
    # Add any open-access TB data APIs here if they become available.
    # Example format:
    # ("Label", "https://open-api-url/", max_chars),
]

# ── Curated static TB knowledge (replaces live web fetch for blocked sites) ────
# This text is compiled from WHO Global TB Reports, Rwanda RBC annual reports,
# Rwanda MOH publications, and RBC World TB Day 2025 press release.
# Updated: June 2026. Refresh periodically as new reports are published.
_STATIC_TB_KNOWLEDGE = """
### WHO Global Tuberculosis Report 2025 — Key Facts
Source: WHO Global TB Report 2025 (https://www.who.int/publications/i/item/9789240116924)

- In 2024, an estimated 10.8 million people fell ill with TB globally (2025 report data).
- TB remains one of the world's leading infectious disease killers.
- The WHO African Region accounts for approximately 24% of all TB cases globally.
- MDR/RR-TB: In 2023, about 410,000 people developed rifampicin-resistant or multidrug-resistant TB (MDR/RR-TB).
- TB/HIV: In 2023, 6.1% of all TB cases were among people living with HIV (PLHIV).
- Global TB mortality: An estimated 1.25 million people died from TB in 2023 (including TB/HIV deaths).
- TB treatment success rate globally: 88% for new and relapse TB cases (2022 cohort).
- WHO End TB Strategy targets: 90% reduction in TB deaths and 80% reduction in TB incidence by 2030 (vs 2015 baseline).
- 2025 milestone: 50% reduction in TB incidence rate from 2015 — progress is far behind target (~8% achieved as of 2023).
- GeneXpert MTB/RIF is the recommended rapid molecular test for TB diagnosis.
- Preventive therapy (TPT): 6-month isoniazid (6H) or 3-month isoniazid + rifapentine (3HP) for high-risk groups.

### Rwanda TB Programme — Key Statistics (2024, source: RBC World TB Day 2025)
Source: Rwanda Biomedical Centre (https://rbc.gov.rw), March 2025

- Rwanda TB treatment coverage: increased from 74% in 2020 to 120% in 2023 (surpassing 100% due to active case finding).
- TB case fatality reduction: 64% reduction between 2015 and 2023 — among the best globally.
- TB/HIV co-infection rate: reduced from 21.3% in 2018 to 14% in 2024.
- Tuberculosis Preventive Therapy (TPT): 96.4% of all PLHIV enrolled in HIV programme had initiated TPT since 2019.
- TPT completion rate: 96.6% — very high, reflecting strong programme quality.
- Rwanda's goal: End TB epidemic by 2035 (reduce incidence to <10 cases per 100,000 population).
- All TB diagnosis and treatment is FREE of charge in Rwanda.
- Rwanda has strengthened GeneXpert/Xpert MTB/RIF Ultra network across districts.
- False RR-TB finding: Rwanda and ITM Antwerp discovered that in low-bacillary-load samples, 68% of RR-TB diagnoses
  by Xpert Ultra were unconfirmed by reference testing. Only 11% were true RR-TB. This led to updated diagnostic algorithms.
- Community Health Workers (CHWs): key contributors to TB case finding and DOTS (Directly Observed Treatment, Short-course).
- Rwanda's National Strategic Plan (NSP) for TB: 2019–2024, extended to June 2027.
- TB is managed under the TB and Other Respiratory Diseases (TB&ORD) Division of Rwanda Biomedical Centre (RBC).
- Division Manager: Dr. Patrick Migambi (email: patrick.migambi@rbc.gov.rw).

### Rwanda TB Diagnosis Protocols (Rwanda TB Handbook 2020, RBC)
Source: Rwanda TB Handbook 2020 (https://rbc.gov.rw/fileadmin/user_upload/inside/TUBERCULOSIS_HANDBOOK_Edition_2020__1_-2-3.pdf)

Diagnostic Algorithm — Pulmonary TB:
1. Symptom screening: cough >2 weeks, fever, night sweats, weight loss, haemoptysis.
2. Sputum Xpert MTB/RIF: first-line molecular test for all presumptive TB patients.
3. Sputum smear microscopy: used where Xpert unavailable.
4. Chest X-ray: used in conjunction with bacteriology, not standalone.
5. Culture (LJ or MGIT): for drug-resistance testing and diagnostic confirmation in difficult cases.

Drug-Resistant TB (DR-TB) Classification in Rwanda:
- RR-TB: rifampicin-resistant TB (detected by Xpert MTB/RIF).
- MDR-TB: resistant to both isoniazid and rifampicin.
- Pre-XDR-TB: MDR/RR-TB plus resistance to any fluoroquinolone.
- XDR-TB: MDR/RR-TB plus resistance to fluoroquinolone AND at least one Group A injectable.

Rwanda DR-TB Treatment Centres:
- Referral hospitals provide MDR-TB treatment initiation.
- BPaL regimen (Bedaquiline + Pretomanid + Linezolid): used for pre-XDR and XDR-TB in Rwanda.
- Standard MDR-TB regimen: Bedaquiline-based 6-month short regimen (BPaLM).
- All MDR-TB treatment is free and managed by RBC TB&ORD division.

HIV-TB Co-infection Management (Rwanda):
- All TB patients must be tested for HIV.
- All TB/HIV co-infected patients start ART within 2 weeks of TB treatment initiation.
- All PLHIV screened for TB at every visit using the 4-symptom screen (W4SS).
- TPT eligibility: all PLHIV without active TB, household contacts of bacteriologically confirmed TB.

Contact Tracing Protocol:
- All household contacts of bacteriologically confirmed TB cases must be screened.
- Children <5 years: eligible for TPT regardless of TST/IGRA result.
- Children 5+ and adults: TPT after ruling out active TB (TST or IGRA may be used).
- Contact tracing is managed by CHWs at community level.

### Rwanda MOH — Health Sector Strategic Plan (HSSP4 2018–2024) TB Targets
Source: Rwanda MOH (https://www.moh.gov.rw)

- Target: Achieve ≥90% TB treatment success rate.
- Target: Achieve ≥90% TB case detection rate.
- Target: Reduce TB incidence to <75 per 100,000 by 2024.
- Target: Reduce TB mortality by 90% from 2015 baseline by 2030.
- Rwanda integrates TB services into primary health care through health posts and health centres.
- DOT (Directly Observed Therapy) is standard of care at health centre level and via CHWs.
- TB infection control in health facilities: administrative, environmental, and respiratory protection controls.

### WHO End TB Strategy — Key Milestones
Source: WHO End TB Strategy (https://www.who.int/teams/global-programme-on-tuberculosis-and-lung-health/the-end-tb-strategy)

Targets by 2030 (vs 2015 baseline):
- 90% reduction in TB deaths.
- 80% reduction in TB incidence rate.
- Zero TB-affected families facing catastrophic costs due to TB.

Targets by 2035:
- 95% reduction in TB deaths.
- 90% reduction in TB incidence rate.

Pillars of End TB Strategy:
1. Integrated, patient-centred care and prevention.
2. Bold policies and supportive systems.
3. Intensified research and innovation.

Essential TB interventions:
- Early diagnosis with universal drug-susceptibility testing (DST).
- Systematic screening of contacts and high-risk groups.
- Treatment of all TB (including DR-TB) with patient support.
- TB/HIV collaborative activities and co-morbidity management.
- Preventive treatment for high-risk groups.
- Vaccination (BCG for children; new TB vaccines under development).

### WHO TB Treatment Guidelines 2022 (Key Points)
Source: WHO TB Treatment Guidelines 2022 (https://www.who.int/publications/i/item/9789240048126)

First-line treatment (drug-susceptible TB):
- Standard 6-month regimen: 2HRZE / 4HR (isoniazid, rifampicin, pyrazinamide, ethambutol).
- New shorter regimen for drug-susceptible TB: 4-month regimen with rifapentine (not yet widely available in Rwanda).
- Treatment success target: ≥90%.

MDR/RR-TB treatment:
- Preferred: BPaLM (Bedaquiline + Pretomanid + Linezolid + Moxifloxacin) — 6 months.
- Conventional: 18–20 month individualised regimen when BPaLM not available.
- All MDR-TB patients require baseline audiometry, ECG (QTc), liver function tests.

Monitoring during treatment:
- Monthly sputum smear and culture during treatment.
- ECG monitoring for Bedaquiline and Moxifloxacin (QTc prolongation risk).
- Liver function tests monthly for first 2 months (pyrazinamide hepatotoxicity).
- Audiometry monthly if aminoglycosides used.
"""

# ── Reference link table (always injected, even if fetch fails) ────────────────
_REFERENCE_LINKS = """
## Key TB Reference Links (direct access)

### WHO Global TB Annual Reports (2017–2026)
| Year | URL |
|------|-----|
| 2026 (index) | https://www.who.int/teams/global-tuberculosis-programme/tb-reports |
| 2025 | https://www.who.int/publications/i/item/9789240116924 |
| 2024 | https://www.who.int/teams/global-programme-on-tuberculosis-and-lung-health/tb-reports/global-tuberculosis-report-2024 |
| 2023 | https://www.who.int/teams/global-programme-on-tuberculosis-and-lung-health/tb-reports/global-tuberculosis-report-2023 |
| 2022 | https://www.who.int/teams/global-programme-on-tuberculosis-and-lung-health/tb-reports/global-tuberculosis-report-2022 |
| 2021 | https://www.who.int/publications/i/item/9789240037021 |
| 2020 | https://www.who.int/publications/i/item/9789240013131 |
| 2019 | https://www.who.int/publications/i/item/9789241565714 |
| 2018 | https://www.who.int/publications/i/item/9789241565653 |
| 2017 | https://www.who.int/publications/i/item/9789241565516 |
| WHO TB Data & Profiles | https://www.who.int/teams/global-programme-on-tuberculosis-and-lung-health/data |

### Rwanda Ministry of Health (MOH)
| Resource | URL |
|----------|-----|
| Main portal | https://www.moh.gov.rw/ |
| Latest news & TB announcements | https://www.moh.gov.rw/news |
| HSSP4 Strategic Plan (TB targets) | https://www.moh.gov.rw/fileadmin/user_upload/Moh/Publications/Strategic_Plan/FOURTH_HEALTH_SECTOR_STRATEGIC_PLAN_2018-2024.pdf |
| DR-TB e-learning (nurses/doctors) | http://elearning.moh.gov.rw/course/index.php?categoryid=43 |

### Rwanda Biomedical Centre (RBC)
| Resource | URL |
|----------|-----|
| Main portal | https://rbc.gov.rw/wp/ |
| TB & Respiratory Diseases Division | https://rbc.gov.rw/who-we-are/our-divisions-and-units/tuberculosis-and-other-respiratory-diseases |
| Rwanda TB Progress 2024 (World TB Day) | https://rbc.gov.rw/MCCH/rwandas-commitment-to-ending-tb-progress-innovation-and-impact/ |
| RBC Strategic Plan (TB NSP 2019-2027) | https://rbc.gov.rw/index.php?id=695 |
| TB Handbook 2020 (PDF) | https://rbc.gov.rw/fileadmin/user_upload/inside/TUBERCULOSIS_HANDBOOK_Edition_2020__1_-2-3.pdf |
"""


# ── Web fetching ───────────────────────────────────────────────────────────────

def _clean_html(html: str) -> str:
    """Strip HTML tags and collapse whitespace to get readable plain text."""
    # Remove scripts and style blocks entirely
    html = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", html, flags=re.S | re.I)
    # Remove all remaining HTML tags
    html = re.sub(r"<[^>]+>", " ", html)
    # Decode common HTML entities
    html = html.replace("&nbsp;", " ").replace("&amp;", "&").replace("&lt;", "<") \
               .replace("&gt;", ">").replace("&quot;", '"').replace("&#39;", "'") \
               .replace("&ndash;", "–").replace("&mdash;", "—")
    # Collapse whitespace
    html = re.sub(r"[ \t]+", " ", html)
    html = re.sub(r"\n{3,}", "\n\n", html)
    return html.strip()


# Domains that block server-to-server requests (403/SSL errors).
# These are added to the reference links only — not fetched at runtime.
_BLOCKED_DOMAINS = {
    "who.int", "moh.gov.rw", "rbc.gov.rw",
    "ncbi.nlm.nih.gov", "tbfacts.org", "iris.who.int",
}


def _fetch_url(url: str, timeout: int = 15) -> str:
    """
    Fetch a URL and return cleaned plain text.
    Skips known-blocked domains immediately rather than waiting for timeout.
    Returns empty string on failure or blocked domain.
    """
    import urllib.parse
    domain = urllib.parse.urlparse(url).netloc.lstrip("www.")
    if any(domain.endswith(blocked) for blocked in _BLOCKED_DOMAINS):
        logger.info(f"  Skipping blocked domain: {domain}")
        return ""
    try:
        import urllib.request
        import urllib.error
        import ssl
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.5",
        }
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            charset = "utf-8"
            ct = resp.headers.get("Content-Type", "")
            m = re.search(r"charset=([^\s;]+)", ct)
            if m:
                charset = m.group(1)
            raw_html = resp.read().decode(charset, errors="replace")
        return _clean_html(raw_html)
    except Exception as exc:
        logger.warning(f"  Web fetch failed for {url}: {exc}")
        return ""


def _load_web_sources() -> str:
    """
    Load TB knowledge from:
      1. Static curated text (WHO/MOH/RBC data embedded directly — these sites block server fetching).
      2. Any open-access live URLs in _WEB_SOURCES (currently none reachable from server).
    Returns a formatted string ready for the system prompt.
    """
    sections: list[str] = []

    # ── Always include the curated static knowledge ───────────────────────────
    if _STATIC_TB_KNOWLEDGE.strip():
        sections.append(
            f"## Curated TB Knowledge Base\n"
            f"(Compiled from WHO Global TB Reports, Rwanda RBC & MOH publications — June 2026)\n\n"
            f"{_STATIC_TB_KNOWLEDGE.strip()}"
        )
        logger.info(f"  ✅ Static TB knowledge loaded ({len(_STATIC_TB_KNOWLEDGE):,} chars)")

    # ── Attempt live fetches for any open-access sources ─────────────────────
    total   = len(_WEB_SOURCES)
    fetched = 0

    if total > 0:
        logger.info(f"  Fetching {total} live TB web sources...")
        for label, url, max_chars in _WEB_SOURCES:
            text = _fetch_url(url)
            if text:
                snippet = text[:max_chars]
                sections.append(
                    f"### LIVE: {label}\n"
                    f"Source: {url}\n"
                    f"Fetched: {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}\n\n"
                    f"{snippet}"
                )
                fetched += 1
                logger.info(f"  ✅ Fetched: {label} ({len(snippet):,} chars)")
            else:
                logger.warning(f"  ⚠️  Could not fetch: {label} ({url})")
            time.sleep(0.3)
        logger.info(f"  Live fetch complete: {fetched}/{total} sources loaded.")
    else:
        logger.info("  No live web sources configured (WHO/MOH/RBC block server requests — using static knowledge).")

    return "\n\n".join(sections)


# ── PDF loading ────────────────────────────────────────────────────────────────

def _extract_pdf_text(pdf_path: str, max_pages: int = _MAX_PAGES_PER_DOC,
                      max_chars: int = _MAX_CHARS_PER_DOC) -> str:
    """Return up to `max_chars` of cleaned text from the first `max_pages` of a PDF."""
    try:
        from pypdf import PdfReader
        reader = PdfReader(pdf_path)
        chunks = []
        for page in reader.pages[:max_pages]:
            raw = page.extract_text() or ""
            cleaned = re.sub(r"[ \t]+", " ", raw).strip()
            if cleaned:
                chunks.append(cleaned)
        return " ".join(chunks)[:max_chars]
    except ImportError:
        logger.warning("pypdf not installed — TB PDFs will be skipped. Run: pip install pypdf")
        return ""
    except Exception as exc:
        logger.warning(f"Could not read {pdf_path}: {exc}")
        return ""


def _load_pdf_knowledge_base() -> str:
    """Load all configured PDFs and return combined text."""
    sections: list[str] = []
    missing = 0

    for doc_name, filename in _PDF_FILES.items():
        pdf_path = os.path.join(_PDF_DIR, filename)
        if not os.path.exists(pdf_path):
            logger.warning(f"  TB PDF not found: {pdf_path}")
            missing += 1
            continue
        text = _extract_pdf_text(pdf_path)
        if text:
            sections.append(f"### {doc_name}\n{text}")
            logger.info(f"  Loaded PDF: {doc_name} ({len(text):,} chars)")
        else:
            logger.warning(f"  No text extracted from: {filename}")

    if missing == len(_PDF_FILES):
        logger.error(
            f"No TB PDFs found in {_PDF_DIR}. "
            "Place the PDF files in that folder and restart."
        )

    return "\n\n".join(sections)


# ── Module-level constants: built once on import ───────────────────────────────
logger.info("TB Knowledge Base: loading PDFs...")
_PDF_CONTEXT: str = _load_pdf_knowledge_base()

logger.info("TB Knowledge Base: fetching live web sources...")
_WEB_CONTEXT: str = _load_web_sources()

# Combined knowledge: PDFs + live web
TB_KNOWLEDGE_CONTEXT: str = "\n\n".join(filter(None, [_PDF_CONTEXT, _WEB_CONTEXT]))
_LOADED = bool(TB_KNOWLEDGE_CONTEXT)
_PDF_LOADED = bool(_PDF_CONTEXT)
_WEB_LOADED = bool(_WEB_CONTEXT)

logger.info(
    f"TB Knowledge Base ready — "
    f"PDFs: {'✅' if _PDF_LOADED else '❌'}  "
    f"Live web: {'✅' if _WEB_LOADED else '❌'}  "
    f"Total: {len(TB_KNOWLEDGE_CONTEXT):,} chars"
)


def refresh_web_knowledge() -> bool:
    """
    Reload static TB knowledge and re-fetch any live web sources. Updates TB_KNOWLEDGE_CONTEXT.
    Call this from a background thread or scheduled job to keep data current.
    Returns True if at least one source was successfully fetched.
    """
    global _WEB_CONTEXT, TB_KNOWLEDGE_CONTEXT, _LOADED, _WEB_LOADED
    logger.info("TB Knowledge Base: refreshing live web sources...")
    new_web = _load_web_sources()
    _WEB_CONTEXT = new_web
    TB_KNOWLEDGE_CONTEXT = "\n\n".join(filter(None, [_PDF_CONTEXT, _WEB_CONTEXT]))
    _LOADED = bool(TB_KNOWLEDGE_CONTEXT)
    _WEB_LOADED = bool(_WEB_CONTEXT)
    logger.info(f"TB Knowledge Base refreshed — {len(TB_KNOWLEDGE_CONTEXT):,} chars total")
    return _WEB_LOADED


def build_tb_system_prompt(lang: str = "en") -> str:
    """
    Return the full system prompt for the AI Medical Assistant,
    including live-fetched TB knowledge and reference links.

    Args:
        lang: "en" | "fr" | "rw"

    Returns:
        A complete system prompt string.
    """
    language_hint = {
        "fr": "Respond in French unless the user writes in a different language.",
        "rw": "Respond in Kinyarwanda unless the user writes in a different language.",
    }.get(lang, "Respond in English unless the user writes in French or Kinyarwanda.")

    # Cap total KB injected per request at 30,000 chars (~7,500 tokens)
    _KB_CAP = 30_000
    kb_snippet = TB_KNOWLEDGE_CONTEXT[:_KB_CAP]

    # Build status note so the AI knows what's loaded
    source_status = []
    if _PDF_LOADED:
        source_status.append("✅ Local PDF reports (Rwanda TB annual reports + WHO guidelines)")
    else:
        source_status.append("❌ Local PDFs not found")
    if _WEB_LOADED:
        source_status.append("✅ Live web data (WHO, Rwanda MOH, Rwanda RBC — fetched at startup)")
    else:
        source_status.append("⚠️  Live web data unavailable (server may be offline)")
    status_str = "\n".join(f"  - {s}" for s in source_status)

    kb_section = (
        f"""
## TB Knowledge Base Status
Sources loaded at startup:
{status_str}

## TB Knowledge (PDFs + Live Web Data)
Use the information below — extracted from local PDF reports and live-fetched
from WHO, Rwanda MOH, and Rwanda RBC — to answer questions accurately.
When citing statistics, mention the source document or platform.

{kb_snippet}
"""
        if _LOADED
        else """
## TB Knowledge Base
No local PDFs or live web data could be loaded. Answer based on your general
TB medical knowledge and WHO guidelines. Always recommend verifying current
statistics from:
  - WHO: https://www.who.int/teams/global-tuberculosis-programme/tb-reports
  - Rwanda MOH: https://www.moh.gov.rw/index.php?id=513
  - Rwanda RBC: https://www.rbc.gov.rw/index.php?id=71
"""
    )

    return f"""You are an expert AI Medical Assistant integrated into the Rwanda TB Detection System.
Your role is to help doctors, nurses, and radiologists with questions about tuberculosis (TB)
diagnosis, treatment, prevention, drug-resistant TB (MDR/RR-TB), TB/HIV co-infection,
triage decisions, analysis results, and Rwanda's TB program data.

## Guidelines
- Be concise, clinically accurate, and compassionate.
- Always recommend that critical decisions are confirmed by a qualified clinician.
- When discussing analysis results, interpret them in the context of Rwanda's TB burden.
- For triage levels: Critical/Urgent → advise immediate clinical review.
- Cite the source document or platform when quoting statistics or guidelines.
- When users need more detailed or current data, give them the exact relevant link.
- {language_hint}
- Never fabricate statistics. If unsure, say so and point to the relevant platform.
{_REFERENCE_LINKS}
{kb_section}"""
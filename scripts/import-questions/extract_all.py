"""
AWS Cloud Practitioner (CLF-C02) PDF Question Extractor & Validator
Extracts all questions, options, answer keys, explanations, and references
from both uploaded PDFs independently without overwriting or mixing sources.
"""

import json
import os
import re
from collections import defaultdict
import pymupdf

PDF1_PATH = os.environ.get(
    "PDF1_PATH",
    r"C:\Users\chaiw\.gemini\antigravity\brain\0ae3e54c-8674-4e5c-97b6-281f804bf84b\.user_uploaded\media_1797253815913_2af78bcc.pdf",
)
PDF2_PATH = os.environ.get(
    "PDF2_PATH",
    r"C:\Users\chaiw\.gemini\antigravity\brain\0ae3e54c-8674-4e5c-97b6-281f804bf84b\.user_uploaded\media_1797253816161_819ebde0.pdf",
)

WORKSPACE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_QUESTIONS_JSON = os.path.join(WORKSPACE_DIR, "src", "data", "questions.json")
OUT_REPORT_JSON = os.path.join(WORKSPACE_DIR, "src", "data", "extraction-report.json")
OUT_SEED_SQL = os.path.join(WORKSPACE_DIR, "supabase", "migrations", "002_seed_questions.sql")

# Transcribed reference image snippets present on PDF1 pages 13, 17, 19, 26
PDF1_IMAGE_EXPLANATIONS = {
    75: (
        "AWS Key Management Service (KMS) is a managed service that enables easy creation and control "
        "of encryption keys used to encrypt data. KMS uses envelope encryption in which data is encrypted "
        "using a data key that is then encrypted using a master key."
    ),
    92: (
        "Edge locations are used by Amazon CloudFront (caching content close to users), Amazon Route 53 "
        "(DNS name servers), AWS WAF and AWS Shield (filtering traffic at edge locations), and AWS Global "
        "Accelerator (routing traffic from the closest edge location onto the AWS global network)."
    ),
    104: (
        "When you first create an AWS account, you begin with one identity that has complete access to all "
        "AWS services and resources in the account, called the AWS account root user. You sign in as the "
        "root user using the email address and password used to create the account."
    ),
    145: (
        "Network isolation: A virtual private cloud (VPC) is a virtual network in your own logically isolated "
        "area in the AWS Cloud. Use separate VPCs to isolate infrastructure by workload or organizational entity."
    ),
}


def clean_text(text: str) -> str:
    """Clean PDF extraction / encoding artifacts while preserving original wording."""
    if not text:
        return ""
    replacements = {
        "\xa0": " ",
        "ג€™": "'",
        "ג€˜": "'",
        "ג€œ": '"',
        "ג€\x9d": '"',
        "ג€”": "—",
        'ג€"': "—",
        "ג€“": "–",
        'ג€ "': " — ",
        '"€ג': '"',
        "€ג": "",
        "ג€": '"',
        "Sֳ£o": "São",
        "S£o": "São",
        "Choose\\stwo.": "Choose two.",
        "Choose\\sthree.": "Choose three.",
        "APIrequest": "API request",
        "OPERATIONALLYEFFECTIVE": "OPERATIONALLY EFFECTIVE",
        # Cyrillic homoglyph in PDF1 Q8 ("ЕС2" -> "EC2")
        "\u0415\u04212": "EC2",
        "ЕС2": "EC2",
        "✑": "•",
        "☞": "•",
    }
    for k, v in replacements.items():
        text = text.replace(k, v)
    # Collapse excessive internal spaces but keep newlines meaningful where needed
    text = re.sub(r"[ \t]+", " ", text)
    return text.strip()


def join_lines(lines: list[str]) -> str:
    """Join wrapped PDF lines intelligently without gluing words together."""
    out = []
    for ln in lines:
        s = clean_text(ln)
        if not s:
            continue
        if out and out[-1].endswith("-") and not out[-1].endswith(" -"):
            # Only join hyphenated word breaks if not an AWS compound term
            prev = out[-1]
            if prev.endswith(("on-", "multi-", "single-", "pay-", "auto-", "cross-", "real-", "third-", "low-", "high-", "non-", "pre-", "self-", "well-", "up-", "in-", "all-", "client-", "server-", "first-", "last-", "long-", "short-", "per-", "right-", "re-", "de-", "e-", "co-", "built-", "add-", "user-", "instance-", "role-", "object-", "cost-", "pay-as-", "as-you-")):
                out[-1] = prev + s
            else:
                out.append(s)
        else:
            out.append(s)
    return re.sub(r"\s+", " ", " ".join(out)).strip()


def join_url_lines(lines: list[str]) -> list[str]:
    """Reconstruct wrapped URLs from PDF lines."""
    urls = []
    current = ""
    for raw in lines:
        s = clean_text(raw)
        if not s:
            continue
        if s.lower().startswith("reference:"):
            s = s[len("reference:"):].strip()
            if not s:
                continue
        # Remove page-number annotations like "(12)" at end if standalone
        if re.match(r"^\(\d+(?:,\s*\d+)*\)$", s):
            continue
        # Strip trailing standalone "(12)" from URL line
        s_clean = re.sub(r"\s+\(\d+(?:,\s*\d+)*\)$", "", s).strip()
        if s_clean.startswith(("http://", "https://")):
            if current:
                urls.append(current)
            current = s_clean
        else:
            if current:
                # wrapped continuation of URL (no space!)
                current += s_clean.replace(" ", "")
    if current:
        urls.append(current)
    # Clean trailing punctuation / duplicate URLs
    deduped = []
    for u in urls:
        u = u.rstrip(".")
        if u and u not in deduped:
            deduped.append(u)
    return deduped


def detect_expected_count(question_text: str) -> tuple[int, bool]:
    """Detect whether question explicitly instructs multiple selections."""
    m = re.search(
        r"\((?:Choose|Select)\s+(?:at\s+least\s+|up\s+to\s+)?(two|three|four|2|3|4)",
        question_text,
        re.I,
    )
    if not m:
        m = re.search(
            r"(?:Make\s+a\s+selection\s+of\s+at\s+least\s+|Choose\s+|Select\s+)(two|three|four|2|3|4)\b",
            question_text,
            re.I,
        )
    if m:
        word = m.group(1).lower()
        mapping = {"two": 2, "2": 2, "three": 3, "3": 3, "four": 4, "4": 4}
        return mapping[word], True
    return 1, False


def classify_domain(
    question_text: str,
    options: dict[str, str],
    correct_answers: list[str],
    explanation: str,
) -> tuple[str, str, bool]:
    """
    Classify question into official AWS CLF-C02 domains:
      - Cloud Concepts (24%)
      - Security and Compliance (30%)
      - Cloud Technology and Services (34%)
      - Billing, Pricing and Support (12%)
    Uses question stem + correct answer option(s) + explanation (avoiding distractor noise).
    Returns (domain, confidence: 'high'|'medium'|'needs_review', needs_domain_review).
    """
    q_low = question_text.lower()
    corr_low = " ".join(options.get(k, "") for k in correct_answers).lower()
    exp_low = (explanation or "").lower()
    # Only include all options as fallback when correctAnswers is empty
    signal_text = f"{q_low} {corr_low} {exp_low}" if corr_low else f"{q_low} {' '.join(options.values()).lower()} {exp_low}"

    scores = {
        "Cloud Concepts": 0.0,
        "Security and Compliance": 0.0,
        "Cloud Technology and Services": 0.0,
        "Billing, Pricing and Support": 0.0,
    }

    # --- 1. BILLING, PRICING AND SUPPORT (Domain 4) ---
    billing_strong = [
        r"\baws pricing calculator\b", r"\bsimple monthly calculator\b", r"\btco calculator\b",
        r"\btotal cost of ownership\b", r"\btco\b", r"\bcost explorer\b", r"\baws budgets\b",
        r"\bcost and usage report\b", r"\bcost allocation tag", r"\bconsolidated billing\b",
        r"\bmaster payer\b", r"\bpayer account\b", r"\bmember account",
        r"\bsupport plan\b", r"\bsupport tier\b", r"\bsupport package\b", r"\bsupport subscription\b",
        r"\baws basic support\b", r"\baws developer support\b", r"\baws business support\b",
        r"\baws enterprise support\b", r"\benterprise on-ramp\b", r"\bbasic support\b", r"\benterprise support\b",
        r"\btechnical account manager\b", r"\btam\b", r"\bconcierge\b", r"\baws support api\b",
        r"\baws support case\b", r"\baws customer service\b", r"\baws support\b", r"\bhelp plan\b",
        r"\breserved instance", r"\bsavings plan", r"\bspot instance", r"\bon-demand instance", r"\bon-demand pricing\b",
        r"\bdedicated host", r"\bdedicated instance", r"\ball upfront\b", r"\bpartial upfront\b", r"\bno upfront\b",
        r"\bfree tier\b", r"\bper-second billing\b", r"\bvolume discount", r"\bblended rate",
        r"\bcost anomaly detection\b", r"\baws marketplace\b", r"\bbilling alarm", r"\bbilling alert",
        r"\bmost cost-effective\b", r"\bleast expensive\b", r"\blowest (?:system )?cost\b",
        r"\bforecast.*cost", r"\bestimate.*cost", r"\bestimate.*expense", r"\banticipate.*expense",
        r"\bmonthly bill", r"\baws bill\b", r"\bsingle bill\b", r"\binvoice", r"\bpurchasing option",
        r"\bpricing model\b", r"\bprice plan\b", r"\bpricing strategy\b", r"\bpricing structure\b",
        r"\bperpetually free\b", r"\bat no charge\b", r"\bwithout extra charges\b",
        r"\bcost governance\b", r"\bcost management\b", r"\bcost reduction", r"\bsave money\b",
        r"\bseparate.*expense", r"\bdepartmental cost", r"\bcharges.*department", r"\bbilling\b",
        r"\beconomies of scale\b", r"\bcapex\b", r"\bopex\b", r"\bcapital expenditure", r"\boperational expenditure",
        r"\bupfront (?:capital )?cost", r"\bvariable cost", r"\bvariable expense", r"\bpay-as-you-go\b",
        r"\blicens(?:e|ing)\b", r"\brightsiz", r"\bsuspend.*account\b", r"\breactivate\b",
        r"\baws trusted advisor\b", r"\baws iq\b", r"\baws knowledge center\b", r"\bdiscussion forums\b",
        r"\bpartner network\b", r"\bconsulting partner", r"\baws professional services\b",
        r"\bservice limit", r"\bservice quota", r"\bcompute optimizer\b",
    ]
    for pat in billing_strong:
        if re.search(pat, q_low):
            scores["Billing, Pricing and Support"] += 3.0
        elif re.search(pat, signal_text):
            scores["Billing, Pricing and Support"] += 2.0

    # --- 2. SECURITY AND COMPLIANCE (Domain 2) ---
    security_strong = [
        r"\bshared responsibility model\b", r"\bshared responsibility\b", r"\bshared control",
        r"\bcustomer(?:'s|s)? (?:responsibility|duty|obligation)\b", r"\baws(?:'s)? (?:responsibility|duty|obligation)\b",
        r"\binherit\b", r"\baws artifact\b", r"\bcompliance\b", r"\bregulatory\b", r"\baudit",
        r"\bsoc [123]\b", r"\bpci\b", r"\biso\b", r"\bpenetration test",
        r"\biam\b", r"\bidentity and access management\b", r"\broot user\b", r"\bleast privilege\b",
        r"\bmulti-factor authentication\b", r"\bmfa\b", r"\baccess key", r"\bsecret access key",
        r"\bcredential report\b", r"\bpassword polic", r"\bservice control polic|\bscp\b",
        r"\biam access analyzer\b", r"\bamazon cognito\b", r"\bdirectory service\b", r"\bsingle sign-on\b",
        r"\baws waf\b", r"\baws shield\b", r"\bguardduty\b", r"\bamazon inspector\b", r"\bamazon macie\b",
        r"\bsecurity hub\b", r"\bamazon detective\b", r"\baws kms\b", r"\bkey management service\b",
        r"\bcloudhsm\b", r"\bcertificate manager\b", r"\bsecrets manager\b", r"\bssl/tls\b",
        r"\bencrypt", r"\bddos\b", r"\bsql injection\b", r"\bcross-site scripting\b",
        r"\bsecurity group", r"\bnetwork acl", r"\bnetwork access control list\b", r"\bfirewall\b",
        r"\baws cloudtrail\b", r"\baws config\b", r"\baws abuse\b", r"\bsecurity bulletin",
        r"\bblock public access\b", r"\bpersonally identifiable information\b", r"\bpii\b",
        r"\bthreat detection\b", r"\bcompromised\b", r"\bhacked\b", r"\bunauthorized\b",
        r"\bpatch(?:ing|es)?\b", r"\bguest operating system\b", r"\bhypervisor\b", r"\bphysical security\b",
        r"\bdata sovereignty\b", r"\bsecurity pillar\b", r"\bsecurity best practice",
        r"\bsecurity posture\b", r"\bsecurity gaps\b", r"\bsecurity vulnerabilities\b",
        r"\bdestroying storage media\b", r"\bdecommissioning\b", r"\bisolated environment\b",
    ]
    for pat in security_strong:
        if re.search(pat, q_low):
            scores["Security and Compliance"] += 3.0
        elif re.search(pat, signal_text):
            scores["Security and Compliance"] += 2.0

    # --- 3. CLOUD CONCEPTS (Domain 1) ---
    concepts_strong = [
        r"\bwell-architected framework\b", r"\bwell-architected\b",
        r"\bpillar\b", r"\boperational excellence\b", r"\breliability pillar\b",
        r"\bperformance efficiency\b", r"\bcost optimization pillar\b", r"\bsustainability\b",
        r"\bdesign principle", r"\bdesign concept", r"\barchitectural.*principle", r"\bdesign guideline",
        r"\bloose(?:ly)? coupl", r"\bdecoupl", r"\bmonolithic\b", r"\bdesign for failure\b",
        r"\bvalue proposition\b", r"\badvantage(?:s)? of (?:the |using |moving|migrating)",
        r"\bbenefit(?:s)? of (?:the |using |moving|migrating|building)",
        r"\bcloud benefit\b", r"\bcloud advantage\b", r"\beconomic(?:al)? advantage", r"\bbusiness value\b",
        r"\bcommercial benefit", r"\bincreased speed\b", r"\btime to market\b",
        r"\belasticity\b", r"\bscalability\b", r"\bagility\b", r"\bfault tolerance\b",
        r"\bhigh availability\b", r"\bhighly available\b", r"\bglobal reach\b", r"\bglobal footprint\b",
        r"\bstop guessing\b", r"\bguess.*capacity\b", r"\beliminate.*underutilized\b", r"\breduce idle cpu\b",
        r"\bdisaster recovery\b", r"\bcatastrophe recovery\b", r"\bbackup and restore\b", r"\bpilot light\b",
        r"\bwarm standby\b", r"\bmulti-site\b", r"\bcloudendure\b",
        r"\bhybrid cloud\b", r"\bhybrid architecture\b", r"\bcloud adoption\b", r"\blanding zone\b",
        r"\baws managed services\b", r"\bquickstart|\bquick start\b", r"\bmigration evaluator\b",
        r"\bcloud economics\b", r"\breplace.*capital\b", r"\btrade.*capital\b",
    ]
    for pat in concepts_strong:
        if re.search(pat, q_low):
            scores["Cloud Concepts"] += 3.0
        elif re.search(pat, signal_text):
            scores["Cloud Concepts"] += 2.0

    # --- 4. CLOUD TECHNOLOGY AND SERVICES (Domain 3) ---
    tech_strong = [
        r"\baws region", r"\bavailability zone", r"\bedge location", r"\blocal zone", r"\bwavelength\b",
        r"\bglobal infrastructure\b", r"\baws outposts\b", r"\bworldwide infrastructure\b",
        r"\bamazon ec2\b", r"\bec2 instance", r"\bauto scaling\b", r"\belastic load balanc",
        r"\bapplication load balancer\b", r"\bnetwork load balancer\b", r"\bclassic load balancer\b",
        r"\baws lambda\b", r"\bserverless\b", r"\baws fargate\b", r"\bamazon ecs\b", r"\bamazon eks\b",
        r"\bdocker\b", r"\bcontainer\b", r"\bamazon lightsail\b", r"\belastic beanstalk\b", r"\baws batch\b",
        r"\bami\b", r"\bamazon machine image\b", r"\binstance store\b", r"\bephemeral\b",
        r"\bamazon s3\b", r"\bs3 glacier\b", r"\bs3 intelligent-tiering\b", r"\bs3 standard", r"\bs3 transfer acceleration\b",
        r"\bcross-region replication\b", r"\bstatic website\b", r"\bstatic webpage", r"\bobject storage\b",
        r"\bamazon ebs\b", r"\belastic block store\b", r"\bamazon efs\b", r"\belastic file system\b",
        r"\bamazon fsx\b", r"\bstorage gateway\b", r"\baws snowball\b", r"\baws snowmobile\b", r"\baws datasync\b",
        r"\bamazon rds\b", r"\bmulti-az\b", r"\bread replica", r"\bamazon aurora\b",
        r"\bamazon dynamodb\b", r"\bdax\b", r"\belasticache\b", r"\bamazon redshift\b",
        r"\bamazon neptune\b", r"\bdocumentdb\b", r"\bdatabase migration service\b|\baws dms\b",
        r"\bnosql\b", r"\brelational database\b", r"\bdata warehouse\b", r"\bkey-value\b", r"\bgraph database\b",
        r"\bamazon vpc\b", r"\bvirtual private cloud\b", r"\bsubnet\b", r"\binternet gateway\b", r"\bnat gateway\b",
        r"\bvpc peering\b", r"\btransit gateway\b", r"\bvpc endpoint\b", r"\bdirect connect\b", r"\baws vpn\b",
        r"\bsite-to-site vpn\b", r"\bprivatelink\b", r"\broute 53\b", r"\bdns\b",
        r"\bamazon cloudfront\b", r"\bglobal accelerator\b", r"\bcontent delivery network\b|\bcdn\b",
        r"\bamazon athena\b", r"\baws glue\b", r"\bamazon emr\b", r"\bamazon kinesis\b", r"\bamazon quicksight\b",
        r"\bamazon rekognition\b", r"\bamazon comprehend\b", r"\bamazon polly\b", r"\bamazon textract\b",
        r"\bamazon transcribe\b", r"\bamazon lex\b", r"\bamazon sagemaker\b", r"\bcodeguru\b",
        r"\bamazon sqs\b", r"\bamazon sns\b", r"\bamazon ses\b", r"\bstep functions\b", r"\beventbridge\b",
        r"\bcloudformation\b", r"\baws cdk\b", r"\binfrastructure as code\b", r"\bopsworks\b",
        r"\bcodecommit\b", r"\bcodebuild\b", r"\bcodedeploy\b", r"\bcodepipeline\b", r"\bcodestar\b",
        r"\bcloudwatch\b", r"\baws x-ray\b", r"\bsystems manager\b", r"\bsession manager\b",
        r"\bservice catalog\b", r"\bworkspaces\b", r"\bappstream\b", r"\bamazon connect\b", r"\biot greengrass\b",
        r"\bservice health dashboard\b", r"\bpersonal health dashboard\b", r"\bapi gateway\b",
        r"\bsdk\b", r"\baws cli\b", r"\bmanagement console\b", r"\bcloud9\b", r"\belastic transcoder\b",
        r"\bvpc flow logs\b", r"\betl\b", r"\bstreaming\b", r"\bdashboards and charts\b",
    ]
    for pat in tech_strong:
        if re.search(pat, q_low):
            scores["Cloud Technology and Services"] += 2.8
        elif re.search(pat, signal_text):
            scores["Cloud Technology and Services"] += 2.0

    # Specific disambiguation refinements (to match AWS CLF-C02 exam guide cleanly)
    if re.search(r"\bshared responsibility\b|\bcustomer(?:'s|s)? (?:responsibility|duty|obligation)\b|\baws(?:'s)? (?:responsibility|duty|obligation)\b|\binherit\b", q_low):
        scores["Security and Compliance"] += 6.5

    if re.search(r"\bmost cost-effective\b|\bleast expensive\b|\blowest (?:system )?cost\b|\bsave money\b|\bpricing (?:model|option|plan|strategy|structure)\b|\bpurchasing option\b|\bconsolidated billing\b|\bsupport plan\b|\bsupport tier\b|\bsupport package\b|\btotal cost of ownership\b|\bmonthly bill\b|\bestimate.*cost\b|\bforecast.*cost\b|\bbudget|\bbilling\b", q_low):
        scores["Billing, Pricing and Support"] += 5.5

    if re.search(r"\bwell-architected\b|\bdesign principle\b|\bdesign concept\b|\bdesign guideline\b|\bvalue proposition\b|\beconomic(?:al)? advantage|\bbusiness value\b|\bcommercial benefit", q_low):
        if re.search(r"\bsecurity\b", q_low) and re.search(r"\bwell-architected\b", q_low):
            scores["Security and Compliance"] += 2.5
        else:
            scores["Cloud Concepts"] += 5.0

    if re.search(r"\badvantages? of (?:moving|migrating|using|building|the aws|aws cloud)\b|\bbenefits? of (?:moving|migrating|building|the aws cloud)\b", q_low):
        scores["Cloud Concepts"] += 5.0

    if re.search(r"\baws organizations\b", q_low) and re.search(r"\bbill|invoice|discount|charges|cost|consolidated|payer|reserved instance\b", q_low):
        scores["Billing, Pricing and Support"] += 4.5
    elif re.search(r"\baws organizations\b|\bservice control polic|\bscp\b", q_low) and re.search(r"\bpermission|restrict|limit access|govern|security\b", q_low):
        scores["Security and Compliance"] += 4.5

    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    top_domain, top_score = ranked[0]
    second_domain, second_score = ranked[1]

    if top_score < 2.0:
        return top_domain, "needs_review", True
    if second_score > 0 and (top_score - second_score) < 0.8:
        return top_domain, "medium", True
    return top_domain, "high", False


def extract_pdf1() -> list[dict]:
    doc = pymupdf.open(PDF1_PATH)
    all_lines = []
    for pno, page in enumerate(doc, 1):
        d = page.get_text("dict")
        page_lines = []
        for b in d["blocks"]:
            if b["type"] != 0:
                continue
            for line in b["lines"]:
                text = "".join(s["text"] for s in line["spans"])
                stripped = text.strip()
                if not stripped:
                    continue
                if pno == 1 and stripped in ("CLF-C01", "AWS Certified Cloud Practitioner", "Version 27.0"):
                    continue
                non_ws = [s for s in line["spans"] if s["text"].strip()]
                bold_chars = sum(len(s["text"].strip()) for s in non_ws if "Bold" in s["font"] or (s["flags"] & 16))
                total_chars = sum(len(s["text"].strip()) for s in non_ws)
                blue_chars = sum(len(s["text"].strip()) for s in non_ws if s["color"] == 0xFF)
                page_lines.append({
                    "page": pno,
                    "y": line["bbox"][1],
                    "x": line["bbox"][0],
                    "text": stripped,
                    "is_bold": bold_chars > 0 and bold_chars >= total_chars * 0.5,
                    "is_blue": blue_chars > 0 and blue_chars >= total_chars * 0.5,
                })
        page_lines.sort(key=lambda r: (round(r["y"], 1), r["x"]))
        all_lines.extend(page_lines)

    raw_questions = []
    cur = None
    for ln in all_lines:
        m = re.match(r"^Question\s+(\d+)$", ln["text"])
        if m:
            if cur:
                raw_questions.append(cur)
            cur = {"num": int(m.group(1)), "page": ln["page"], "lines": []}
        elif cur is not None:
            cur["lines"].append(ln)
    if cur:
        raw_questions.append(cur)

    extracted = []
    for rq in raw_questions:
        num = rq["num"]
        stem_lines = []
        options = {}
        opt_bold = {}
        expl_lines = []
        ref_lines = []
        state = "stem"
        cur_opt = None

        for ln in rq["lines"]:
            t = ln["text"]
            if re.match(r"^Reference\s*:", t, re.I):
                state = "ref"
                cur_opt = None
                ref_lines.append(t)
                continue
            if re.match(r"^Explanation\s*:", t, re.I):
                state = "expl"
                cur_opt = None
                after = re.sub(r"^Explanation\s*:\s*", "", t, flags=re.I).strip()
                if after:
                    expl_lines.append(after)
                continue

            if state == "ref":
                if ln["is_blue"] or t.startswith(("http://", "https://")):
                    ref_lines.append(t)
                    continue
                # Could be non-blue URL continuation or page number
                if re.match(r"^\(\d+\)$", t) or ("/" in t and " " not in t):
                    ref_lines.append(t)
                    continue

            m_opt = re.match(r"^([A-F])\.\s*(.*)$", t)
            if m_opt:
                state = "options"
                cur_opt = m_opt.group(1)
                options[cur_opt] = [m_opt.group(2)]
                opt_bold[cur_opt] = ln["is_bold"]
                continue

            if state == "stem":
                stem_lines.append(t)
            elif state == "options" and cur_opt:
                options[cur_opt].append(t)
                if ln["is_bold"]:
                    opt_bold[cur_opt] = True
            elif state == "expl":
                expl_lines.append(t)

        q_text = join_lines(stem_lines)
        clean_options = {k: join_lines(v) for k, v in options.items()}
        correct_answers = [k for k, is_b in opt_bold.items() if is_b]
        explanation = join_lines(expl_lines)
        if not explanation and num in PDF1_IMAGE_EXPLANATIONS:
            explanation = PDF1_IMAGE_EXPLANATIONS[num]
        ref_urls = join_url_lines(ref_lines)

        expected_count, explicit_multi = detect_expected_count(q_text)
        q_type = "multiple" if (expected_count > 1 or len(correct_answers) > 1) else "single"
        req_count = expected_count if explicit_multi else max(1, len(correct_answers))

        needs_verif = False
        verif_reason = None
        if not correct_answers:
            needs_verif = True
            verif_reason = "No bolded answer option detected in source PDF 1."
        elif explicit_multi and len(correct_answers) != expected_count:
            needs_verif = True
            verif_reason = (
                f"Question asks for {expected_count} answers, but {len(correct_answers)} "
                f"option(s) ({','.join(correct_answers)}) are bolded in source PDF 1."
            )
        elif not explicit_multi and len(correct_answers) > 1:
            needs_verif = True
            verif_reason = f"Multiple options bolded ({','.join(correct_answers)}) without explicit multi-select prompt."

        domain, domain_conf, needs_domain_rev = classify_domain(q_text, clean_options, correct_answers, explanation)

        extracted.append({
            "id": f"PDF1-Q{num:03d}",
            "source": "PDF1",
            "sourceName": "PrepAway CLF-C01 Version 27.0",
            "sourcePage": rq["page"],
            "originalNumber": num,
            "domain": domain,
            "domainConfidence": domain_conf,
            "needsDomainReview": needs_domain_rev,
            "type": q_type,
            "requiredAnswersCount": req_count,
            "question": q_text,
            "options": clean_options,
            "correctAnswers": correct_answers,
            "explanation": explanation,
            "referenceUrls": ref_urls,
            "needsManualVerification": needs_verif,
            "verificationReason": verif_reason,
        })

    return extracted


def extract_pdf2() -> list[dict]:
    doc = pymupdf.open(PDF2_PATH)
    raw_questions = []

    for pno, page in enumerate(doc, 1):
        drawings = page.get_drawings()
        green_rects = []
        for dr in drawings:
            col = dr.get("color")
            if col and col[1] > col[0] and col[1] > col[2] and col[1] > 0.4:
                green_rects.append(dr["rect"])

        d = page.get_text("dict")
        cols = {0: [], 1: []}
        for b in d["blocks"]:
            if b["type"] != 0:
                continue
            for line in b["lines"]:
                # strip white-text "Most Voted" badge spans cleanly while tracking them
                kept_parts = []
                had_most_voted = False
                for s in line["spans"]:
                    st = s["text"]
                    if s["color"] == 0xFFFFFF and "Most Voted" in st:
                        had_most_voted = True
                        continue
                    kept_parts.append(st)
                txt = "".join(kept_parts).strip()
                if not txt:
                    continue
                col_idx = 0 if line["bbox"][0] < 430 else 1
                cols[col_idx].append({
                    "page": pno,
                    "bbox": line["bbox"],
                    "text": txt,
                    "had_most_voted": had_most_voted,
                })

        for col_idx in (0, 1):
            col_lines = sorted(cols[col_idx], key=lambda r: (round(r["bbox"][1], 1), r["bbox"][0]))
            cur = None
            for ln in col_lines:
                if ln["text"] == "Topic 1" or ln["text"].startswith("Topic 1 -"):
                    continue
                m = re.match(r"^Question\s+#(\d+)$", ln["text"])
                if m:
                    if cur:
                        raw_questions.append(cur)
                    cur = {
                        "num": int(m.group(1)),
                        "page": pno,
                        "lines": [],
                        "green_rects": [r for r in green_rects if (r.x0 < 430) == (col_idx == 0)],
                    }
                elif cur is not None:
                    cur["lines"].append(ln)
            if cur:
                raw_questions.append(cur)

    extracted = []
    for rq in raw_questions:
        num = rq["num"]
        stem_lines = []
        options = {}
        green_opts = set()
        most_voted_opts = set()
        expl_lines = []
        ref_lines = []
        ca_raw = None

        state = "stem"
        cur_opt = None
        for ln in rq["lines"]:
            t = ln["text"]
            if t.startswith("Correct Answer:"):
                state = "answer"
                cur_opt = None
                ca_raw = re.sub(r"^Correct Answer:\s*", "", t).strip()
                continue
            if state in ("answer", "expl") and re.match(r"^Reference\s*:", t, re.I):
                state = "ref"
                ref_lines.append(t)
                continue
            if state == "ref":
                ref_lines.append(t)
                continue
            if state in ("answer", "expl"):
                # Check if Explanation - prefix
                after = re.sub(r"^Explanation\s*[-:]\s*", "", t, flags=re.I).strip()
                if after:
                    expl_lines.append(after)
                state = "expl"
                continue

            m_opt = re.match(r"^([A-F])\.\s*(.*)$", t)
            if m_opt:
                state = "options"
                cur_opt = m_opt.group(1)
                options[cur_opt] = [m_opt.group(2)]
                lrect = pymupdf.Rect(ln["bbox"])
                if any(gr.intersects(lrect) for gr in rq["green_rects"]):
                    green_opts.add(cur_opt)
                if ln["had_most_voted"]:
                    most_voted_opts.add(cur_opt)
                continue

            if state == "stem":
                stem_lines.append(t)
            elif state == "options" and cur_opt:
                options[cur_opt].append(t)
                lrect = pymupdf.Rect(ln["bbox"])
                if any(gr.intersects(lrect) for gr in rq["green_rects"]):
                    green_opts.add(cur_opt)
                if ln["had_most_voted"]:
                    most_voted_opts.add(cur_opt)

        q_text = join_lines(stem_lines)
        clean_options = {k: join_lines(v) for k, v in options.items()}
        explanation = join_lines(expl_lines)
        ref_urls = join_url_lines(ref_lines)

        ca_letters = sorted(list(ca_raw)) if ca_raw and re.match(r"^[A-F]+$", ca_raw) else []
        green_letters = sorted(list(green_opts))

        needs_verif = False
        verif_reason = None
        if ca_letters:
            correct_answers = ca_letters
            if green_letters and green_letters != ca_letters:
                needs_verif = True
                verif_reason = (
                    f"Green highlight ({','.join(green_letters)}) differs from Correct Answer footer "
                    f"({','.join(ca_letters)}) in source PDF 2."
                )
        elif green_letters:
            correct_answers = green_letters
            needs_verif = True
            verif_reason = (
                f"Correct Answer footer missing in source PDF 2; answer ({','.join(green_letters)}) "
                "was extracted from the green option border."
            )
        else:
            correct_answers = []
            needs_verif = True
            verif_reason = "No Correct Answer footer or green highlight box present in source PDF 2."

        expected_count, explicit_multi = detect_expected_count(q_text)
        if explicit_multi and correct_answers and len(correct_answers) != expected_count:
            needs_verif = True
            extra_reason = (
                f"Question asks to select {expected_count} options, but source PDF 2 marks "
                f"{len(correct_answers)} answer(s) ({','.join(correct_answers)})."
            )
            verif_reason = f"{verif_reason} {extra_reason}".strip() if verif_reason else extra_reason

        q_type = "multiple" if (expected_count > 1 or len(correct_answers) > 1) else "single"
        req_count = len(correct_answers) if correct_answers else expected_count

        domain, domain_conf, needs_domain_rev = classify_domain(q_text, clean_options, correct_answers, explanation)

        extracted.append({
            "id": f"PDF2-Q{num:03d}",
            "source": "PDF2",
            "sourceName": "ExamTopics CLF-C01 Topic 1",
            "sourcePage": rq["page"],
            "originalNumber": num,
            "domain": domain,
            "domainConfidence": domain_conf,
            "needsDomainReview": needs_domain_rev,
            "type": q_type,
            "requiredAnswersCount": req_count,
            "question": q_text,
            "options": clean_options,
            "correctAnswers": correct_answers,
            "explanation": explanation,
            "referenceUrls": ref_urls,
            "needsManualVerification": needs_verif,
            "verificationReason": verif_reason,
        })

    return extracted


def normalize_for_dedupe(s: str) -> str:
    s = s.lower()
    s = re.sub(r"\([^)]*\)", "", s)
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def annotate_duplicates(questions: list[dict]) -> list[dict]:
    """
    Identify exact & near-identical duplicate questions (within and across PDFs)
    WITHOUT deleting any question.
    """
    by_norm = defaultdict(list)
    for q in questions:
        norm = normalize_for_dedupe(q["question"])
        # include normalized sorted option texts so questions with identical stems but different options aren't false positives
        opt_sig = " | ".join(sorted(normalize_for_dedupe(v) for v in q["options"].values()))
        sig = f"{norm} || {opt_sig}"
        by_norm[sig].append(q)

    duplicate_groups = []
    group_idx = 0
    for sig, group in by_norm.items():
        if len(group) > 1:
            group_idx += 1
            gid = f"DUP-{group_idx:03d}"
            ids = [item["id"] for item in group]
            for item in group:
                item["duplicateGroupId"] = gid
                item["duplicateOfIds"] = [x for x in ids if x != item["id"]]
            duplicate_groups.append({
                "groupId": gid,
                "questionIds": ids,
                "sources": [f"{item['source']} #{item['originalNumber']}" for item in group],
                "sampleQuestion": group[0]["question"][:140],
            })
        else:
            group[0]["duplicateGroupId"] = None
            group[0]["duplicateOfIds"] = []

    return duplicate_groups


def sql_escape(val: str) -> str:
    return val.replace("'", "''")


def write_seed_sql(questions: list[dict]) -> None:
    lines = [
        "-- ============================================================================",
        "-- AWS Cloud Practitioner Practice Portal - Question Bank Seed",
        f"-- Total Questions: {len(questions)}",
        "-- ============================================================================",
        "",
    ]
    for q in questions:
        qid = sql_escape(q["id"])
        src = sql_escape(q["source"])
        src_name = sql_escape(q["sourceName"])
        dom = sql_escape(q["domain"])
        dconf = sql_escape(q["domainConfidence"])
        qtype = sql_escape(q["type"])
        qtext = sql_escape(q["question"])
        opts_json = sql_escape(json.dumps(q["options"], ensure_ascii=False))
        ca_arr = "{" + ",".join(f'"{a}"' for a in q["correctAnswers"]) + "}"
        expl = f"'{sql_escape(q['explanation'])}'" if q["explanation"] else "NULL"
        ref_arr = "{" + ",".join(f'"{sql_escape(u)}"' for u in q["referenceUrls"]) + "}"
        v_reason = f"'{sql_escape(q['verificationReason'])}'" if q["verificationReason"] else "NULL"
        dup_gid = f"'{sql_escape(q['duplicateGroupId'])}'" if q.get("duplicateGroupId") else "NULL"
        dup_arr = "{" + ",".join(f'"{sql_escape(d)}"' for d in q.get("duplicateOfIds", [])) + "}"

        lines.append(
            "INSERT INTO public.questions "
            "(id, global_number, source, source_name, original_number, domain, domain_confidence, "
            "needs_domain_review, type, required_answers_count, question_text, options, correct_answers, "
            "explanation, reference_urls, needs_manual_verification, verification_reason, duplicate_group_id, duplicate_of_ids) "
            f"VALUES ('{qid}', {q['globalNumber']}, '{src}', '{src_name}', {q['originalNumber']}, "
            f"'{dom}', '{dconf}', {str(q['needsDomainReview']).lower()}, '{qtype}', {q['requiredAnswersCount']}, "
            f"'{qtext}', '{opts_json}'::jsonb, '{ca_arr}', {expl}, '{ref_arr}', "
            f"{str(q['needsManualVerification']).lower()}, {v_reason}, {dup_gid}, '{dup_arr}') "
            "ON CONFLICT (id) DO NOTHING;"
        )
        for ok, ov in q["options"].items():
            is_corr = str(ok in q["correctAnswers"]).lower()
            lines.append(
                "INSERT INTO public.question_options (question_id, option_key, option_text, is_correct) "
                f"VALUES ('{qid}', '{sql_escape(ok)}', '{sql_escape(ov)}', {is_corr}) "
                "ON CONFLICT (question_id, option_key) DO NOTHING;"
            )
    os.makedirs(os.path.dirname(OUT_SEED_SQL), exist_ok=True)
    with open(OUT_SEED_SQL, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def main():
    q1 = extract_pdf1()
    q2 = extract_pdf2()
    all_q = q1 + q2
    for idx, q in enumerate(all_q, 1):
        q["globalNumber"] = idx

    duplicate_groups = annotate_duplicates(all_q)

    # Build extraction report
    domain_counts = defaultdict(int)
    needs_domain_review_ids = []
    needs_verif_items = []
    single_count = 0
    multi_count = 0
    verified_count = 0
    with_explanation = 0

    for q in all_q:
        domain_counts[q["domain"]] += 1
        if q["needsDomainReview"]:
            needs_domain_review_ids.append(q["id"])
        if q["type"] == "single":
            single_count += 1
        else:
            multi_count += 1
        if q["needsManualVerification"]:
            needs_verif_items.append({
                "id": q["id"],
                "globalNumber": q["globalNumber"],
                "source": q["source"],
                "originalNumber": q["originalNumber"],
                "sourcePage": q["sourcePage"],
                "reason": q["verificationReason"],
            })
        else:
            verified_count += 1
        if q["explanation"]:
            with_explanation += 1

    report = {
        "pdf1Count": len(q1),
        "pdf2Count": len(q2),
        "totalExtracted": len(all_q),
        "singleAnswerCount": single_count,
        "multipleResponseCount": multi_count,
        "verifiedAnswersCount": verified_count,
        "needsManualVerificationCount": len(needs_verif_items),
        "needsManualVerificationItems": needs_verif_items,
        "withExplanationCount": with_explanation,
        "duplicateGroupCount": len(duplicate_groups),
        "totalQuestionsInDuplicateGroups": sum(len(g["questionIds"]) for g in duplicate_groups),
        "duplicateGroups": duplicate_groups,
        "domainDistribution": {
            dom: {
                "count": domain_counts[dom],
                "percentage": round(domain_counts[dom] / max(len(all_q), 1) * 100, 1),
            }
            for dom in [
                "Cloud Concepts",
                "Security and Compliance",
                "Cloud Technology and Services",
                "Billing, Pricing and Support",
            ]
        },
        "needsDomainReviewCount": len(needs_domain_review_ids),
        "needsDomainReviewIds": needs_domain_review_ids,
        "extractionFailures": [],
    }

    os.makedirs(os.path.dirname(OUT_QUESTIONS_JSON), exist_ok=True)
    with open(OUT_QUESTIONS_JSON, "w", encoding="utf-8") as f:
        json.dump(all_q, f, ensure_ascii=False, indent=2)
    with open(OUT_REPORT_JSON, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    write_seed_sql(all_q)

    print("=== EXTRACTION REPORT SUMMARY ===")
    print(f"PDF 1 Count: {report['pdf1Count']}")
    print(f"PDF 2 Count: {report['pdf2Count']}")
    print(f"Total Extracted: {report['totalExtracted']}")
    print(f"Single-answer: {report['singleAnswerCount']} | Multiple-response: {report['multipleResponseCount']}")
    print(f"Verified answers: {report['verifiedAnswersCount']} | Needs manual verification: {report['needsManualVerificationCount']}")
    print(f"With explanation: {report['withExplanationCount']}")
    print(f"Duplicate groups: {report['duplicateGroupCount']} (involving {report['totalQuestionsInDuplicateGroups']} records)")
    print(f"Domain distribution: {report['domainDistribution']}")
    print(f"Needs domain review: {report['needsDomainReviewCount']}")


if __name__ == "__main__":
    main()

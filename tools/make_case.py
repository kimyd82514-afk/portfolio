"""공개용 케이스 파일 만들기

사용법 (터미널):
    python tools/make_case.py private/P_meta.json private/P_daily.csv data/cases/P.json

- 첫 번째 파일: 케이스 설명(제목, 비교 기간, 문제·실행·결과 등) — 비공개 폴더에 둡니다.
- 두 번째 파일: 일자별 광고 성과 CSV (공통 구조) — 비공개 폴더에 둡니다.
    열: date, impressions, clicks, cost, conversions, conversion_value
    (platform, channel, device, campaign_name 열이 있어도 됩니다. 일자별로 합산합니다.)
- 세 번째 파일: 공개용 결과 JSON — 이것만 GitHub에 올라갑니다.

공개 결과에는 실제 금액·건수가 들어가지 않습니다.
  · 금액·건수 → 구간 표기 (예: 1,000만원대, 300건대)
  · 비율 지표(CTR, CVR, ROAS)와 증감률 → 그대로
  · 일자별 추이 → 비교 전 기간 하루 평균을 100으로 둔 지수 + 일자별 ROAS
    (광고비가 비교 전 하루 평균의 20% 미만인 날은 ROAS를 비워 둠)
"""
import csv, json, math, sys
from collections import defaultdict
from datetime import date

FIELDS = ["impressions", "clicks", "cost", "conversions", "conversion_value"]


def band(v, unit):
    """금액·건수를 구간 문자열로 (앞자리 한 자리만 남김)."""
    if v is None:
        return None
    if v <= 0:
        return "0" + unit
    mag = 10 ** int(math.floor(math.log10(v)))
    low = int(v // mag) * mag
    if unit == "원":
        if low >= 100_000_000:
            n = low / 100_000_000
            s = f"{n:g}억"
        elif low >= 10_000:
            s = f"{low // 10_000:,}만"
        else:
            s = f"{low:,}"
        return s + "원대"
    if low >= 10_000:
        return f"{low // 10_000:,}만{unit}대"
    return f"{low:,}{unit}대"


def load_daily(path):
    days = defaultdict(lambda: dict.fromkeys(FIELDS, 0.0))
    with open(path, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            d = row["date"][:10]
            for k in FIELDS:
                v = (row.get(k) or "").replace(",", "").strip()
                days[d][k] += float(v) if v else 0.0
    return dict(sorted(days.items()))


def in_range(d, r):
    return r["from"] <= d <= r["to"]


def totals(days, r):
    sel = {d: v for d, v in days.items() if in_range(d, r)}
    t = dict.fromkeys(FIELDS, 0.0)
    for v in sel.values():
        for k in FIELDS:
            t[k] += v[k]
    active = [d for d, v in sel.items() if v["cost"] > 0 or v["impressions"] > 0]
    t["days"] = len(active)
    return t, sel


def ratio(a, b):
    return a / b if b else None


def derived(t):
    return {
        "ctr": ratio(t["clicks"], t["impressions"]),
        "cpc": ratio(t["cost"], t["clicks"]),
        "cvr": ratio(t["conversions"], t["clicks"]),
        "cpa": ratio(t["cost"], t["conversions"]),
        "roas": ratio(t["conversion_value"], t["cost"]),
    }


def change(a, b):
    if a in (None, 0) or b is None:
        return None
    return round(b / a - 1, 4)


def main(meta_path, csv_path, out_path):
    meta = json.load(open(meta_path, encoding="utf-8"))
    days = load_daily(csv_path)
    tb, sel_b = totals(days, meta["before"])
    ta, sel_a = totals(days, meta["after"])
    per_day = meta.get("compare_per_day", tb["days"] != ta["days"])

    def base(t, k):
        return t[k] / t["days"] if per_day and t["days"] else t[k]

    db, da = derived(tb), derived(ta)
    kpis = []
    for key, label, unit, invert in [
        ("cost", "광고비", "원", None), ("conversion_value", "전환매출", "원", False),
        ("impressions", "노출", "회", False), ("clicks", "클릭", "회", False),
        ("conversions", "전환", "건", False)]:
        kpis.append({"key": key, "label": label, "kind": "band",
                     "before": band(tb[key], unit), "after": band(ta[key], unit),
                     "change": change(base(tb, key), base(ta, key)), "invert": invert})
    for key, label, kind, unit, invert in [
        ("ctr", "CTR", "pct", None, False), ("cpc", "CPC", "band", "원", True),
        ("cvr", "전환율", "pct", None, False), ("cpa", "CPA", "band", "원", True),
        ("roas", "ROAS", "pct", None, False)]:
        if kind == "pct":
            b = round(db[key], 4) if db[key] is not None else None
            a = round(da[key], 4) if da[key] is not None else None
        else:
            b, a = band(db[key], unit), band(da[key], unit)
        kpis.append({"key": key, "label": label, "kind": kind, "before": b, "after": a,
                     "change": change(db[key], da[key]), "invert": invert})

    avg_cost = tb["cost"] / max(tb["days"], 1)
    avg_rev = tb["conversion_value"] / max(tb["days"], 1)
    series = []
    for d, v in {**sel_b, **sel_a}.items():
        if v["cost"] <= 0 and v["impressions"] <= 0:
            continue
        series.append({
            "date": d,
            "period": "before" if in_range(d, meta["before"]) else "after",
            "cost_idx": round(v["cost"] / avg_cost * 100, 1) if avg_cost else None,
            "revenue_idx": round(v["conversion_value"] / avg_rev * 100, 1) if avg_rev else None,
            # 광고비가 아주 적은 날(비교 전 하루 평균의 20% 미만)은 ROAS가 비정상적으로 튀므로 표시하지 않음
            "roas": round(v["conversion_value"] / v["cost"], 4) if v["cost"] and avg_cost and v["cost"] >= avg_cost * 0.2 else None,
        })

    out = {k: meta[k] for k in meta if k not in ("compare_per_day",)}
    out["compare_per_day"] = per_day
    out["days"] = {"before": tb["days"], "after": ta["days"]}
    out["kpis"] = kpis
    out["series"] = series
    json.dump(out, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"저장: {out_path} (비교 전 {tb['days']}일 / 비교 후 {ta['days']}일, 일평균 비교={per_day})")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print(__doc__)
        sys.exit(1)
    main(*sys.argv[1:])

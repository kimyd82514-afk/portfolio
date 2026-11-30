# 김도현 · 퍼포먼스 마케팅 포트폴리오

Meta · 네이버 검색광고 · Google Ads 운영 경력과 대표 프로젝트를 정리한 공개용 포트폴리오입니다.
비공개 광고 대시보드(Marketing Intelligence)와 같은 민트·화이트 디자인을 씁니다.

- 페이지 주소: https://kimyd82514-afk.github.io/portfolio/
- 고객사는 이니셜로, 금액·건수는 구간으로만 표기합니다. 원본 광고 데이터는 이 저장소에 포함하지 않습니다.

## 구조
```
index.html            개요 (프로필 · 대표 프로젝트 · 경력)
case.html?id=P        케이스 상세 (KPI 카드 · 차트 · 성과 비교표)
data/site.json        프로필 · 경력 · 역량
data/cases/*.json     케이스별 공개용 데이터
tools/make_case.py    원본 CSV → 공개용 케이스 파일 변환
docs/케이스_추가_방법.md
```
차트: [Chart.js](https://www.chartjs.org/) (MIT, `assets/vendor/`)

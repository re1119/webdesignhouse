# webdesignhouse

ReWeb：子芸的設計素材目錄，網址 https://re1119.github.io/webdesignhouse/

## 頁面
| 檔案 | 內容 |
|---|---|
| `index.html` | 首頁：滴管小芽吉祥物主視覺、搜尋（品牌／色碼）、New arrivals |
| `explore.html` | 產業、風格、平台三組 Pill 篩選，每個選項標數量 |
| `brand.html?id=` | 單一網站說明頁：配色（點擊複製）、字體、客群、風格、特效、我喜歡的地方 |
| `colors.html` | 所有收錄顏色，點一個色看主色接近的網站 |
| `assets.html` | 圖示、插圖、字體、照片，附授權與用途；下方是海報牆 |
| `portfolio.html` | 作品集，讀 `data/works.json`；點封面會浮出預覽視窗 |
| `basket.html` | 提示詞籃：自動組成給 AI 的提示詞（存在這台瀏覽器裡） |
| `404.html` | 找不到頁面 |

## 資料（改這裡就會更新網站）
- `data/brands.json`：品牌網站。欄位 `id, name, url, industry, year, addedAt, audience, palette, fonts, styles, platforms, effects, liked, note`。缺欄位或空值都有預設值，不會讓頁面壞掉。
- `data/works.json`：作品。`preview` 是預覽視窗的分頁，可放多個：圖片 `{"type":"images","src":["assets/works/…"]}`、網頁 `{"type":"web","url":"https://…","phone":true}`（`phone` 用手機寬度顯示）、PDF `{"type":"pdf","src":"assets/works/….pdf"}`。沒寫 `preview` 就放大封面圖。有些網站禁止被嵌入，那種只放圖片。`featured: true` 的作品放在最上面的精選區，`group` 決定篩選按鈕，`period` 是期間，`notes` 是預覽視窗「About」裡的說明卡片（`title`、`text`）。公開頁面不放學號、聯絡方式與需要登入的連結。
- `data/assets.json`：素材。欄位 `id, name, type, license, url, goodFor`。
- `data/taxonomy.json`：篩選選項（產業、風格、平台、素材類型），數量為 0 的選項也會顯示。
- `data/posters.json`：海報素材（圖片在 `assets/posters/`），欄位 `id, title, image, palette, styles, theme, source, addedAt`；配色是從圖片抽出的近似色。
- 顏色頁直接從 `brands.json` 的 `palette` 算出來，不另外存。

品牌卡片用主色畫的簡化預覽。

## 樣式
- `css/reweb.css`、`js/reweb.js`
- 原本的共用風格包 `STYLE.md`、`style/`、`style-preview.html` 保留不動。

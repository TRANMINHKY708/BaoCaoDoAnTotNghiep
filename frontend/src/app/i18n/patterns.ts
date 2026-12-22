/** Ordered regex translation rules for dynamic/templated Vietnamese UI strings. */

export type PatternRule = [RegExp, (...args: string[]) => string];

export function buildPatternRules(lookup: (text: string) => string): PatternRule[] {
  const tr = (s: string) => lookup(s.trim());
  return [
    // Churn watchlist & risk filters with counts: "Rủi ro Cao (12)", "Chưa có snapshot (3)"
    [/^(.+?)\s*\(([0-9.,]+)\)$/, (_, label, count) => `${tr(label)} (${count})`],

    // Churn & retention dynamic sentences
    [/^Rủi ro (Cao|Trung bình|Thấp)$/i, (_, lvl) => `${tr(lvl)} Risk`],
    [/^([0-9.,]+) khách đang hoạt động$/, (_, n) => `${n} active customers`],
    [/^([0-9.,]+) khách chưa có snapshot$/, (_, n) => `${n} customers without snapshot`],
    [/^([0-9.,]+%?) số khách được dự báo$/, (_, p) => `${p} of scored customers`],
    [/^([0-9.,]+) khách theo bộ lọc$/, (_, n) => `${n} filtered customers`],
    [/^thiếu ([0-9.,]+) thuộc tính$/, (_, n) => `missing ${n} features`],
    [
      /^Thiếu ([0-9.,]+) thuộc tính \((.+)\); mô hình tự điền theo dữ liệu huấn luyện\.$/,
      (_, n, list) =>
        `Missing ${n} features (${list
          .split(', ')
          .map(tr)
          .join(', ')}); imputed from training data.`,
    ],
    [/^Thiếu dữ liệu: (.+)\.$/, (_, list) => `Missing data: ${list.split(', ').map(tr).join(', ')}.`],
    [/^Thiếu: (.+)\.$/, (_, list) => `Missing: ${list.split(', ').map(tr).join(', ')}.`],
    [/^· thiếu (.+)$/, (_, list) => `· missing ${list.split(', ').map(tr).join(', ')}`],
    [
      /^Vượt ngưỡng cảnh báo ([0-9.,]+): nên đưa vào danh sách chăm sóc\.$/,
      (_, t) => `Above alert threshold ${t}: recommended for retention outreach.`,
    ],
    [/^Dưới ngưỡng cảnh báo ([0-9.,]+)\.$/, (_, t) => `Below alert threshold ${t}.`],
    [/^Xác suất rời bỏ ([0-9.,]+%?)$/, (_, p) => `Churn probability ${p}`],
    [/^Tỷ lệ rời bỏ chung ([0-9.,]+%?)$/, (_, p) => `Overall churn rate ${p}`],
    [/^F1 tại ngưỡng ([0-9.,]+)$/, (_, t) => `F1 at threshold ${t}`],
    [/^Tại ngưỡng ([0-9.,]+): ([0-9.,]+)$/, (_, t, v) => `At threshold ${t}: ${v}`],
    [/^ngưỡng ([0-9.,]+)$/, (_, t) => `threshold ${t}`],
    [
      /^Bắt được ([0-9.,]+) \/ ([0-9.,]+) khách rời bỏ$/,
      (_, a, b) => `Captured ${a} / ${b} churned customers`,
    ],
    [/^Báo nhầm ([0-9.,]+) khách còn hoạt động$/, (_, n) => `${n} false alerts on active customers`],
    [
      /^([0-9.,]+%?) số khách · ([0-9.,]+) \/ 1\.000$/,
      (_, p, n) => `${p} of customers · ${n} / 1,000`,
    ],
    [
      /^rời bỏ thực tế · chứa ([0-9.,]+%?) khách rời bỏ$/,
      (_, p) => `actual churn · contains ${p} of churners`,
    ],
    [
      /^Ngưỡng cảnh báo ([0-9.,]+) · mức Thấp dưới ([0-9.,]+), Cao từ ([0-9.,]+)$/,
      (_, d, low, high) => `Alert threshold ${d} · Low below ${low}, High from ${high}`,
    ],
    [
      /^ROC-AUC ([0-9.,]+) · F1 ([0-9.,]+) trên ([0-9.,]+) bản ghi kiểm tra, chấm một lần$/,
      (_, auc, f1, rows) => `ROC-AUC ${auc} · F1 ${f1} on ${rows} holdout rows (scored once)`,
    ],
    [
      /^Macro F1 ([0-9.,]+) \(KTC 95%: ([0-9.,]+)–([0-9.,]+)\) trên ([0-9.,]+) bản ghi kiểm tra, chấm một lần$/,
      (_, f1, lo, hi, rows) =>
        `Macro F1 ${f1} (95% CI: ${lo}–${hi}) on ${rows} holdout rows (scored once)`,
    ],

    // Retry / rate limit / password / auth dynamic messages
    [
      /^Thử lại sau khoảng ([0-9.,]+) giây\. Không tự gửi lại yêu cầu\.$/,
      (_, s) => `Retry after about ${s} seconds. Requests are not retried automatically.`,
    ],
    [/^Mã hỗ trợ: (.+)$/, (_, id) => `Support ID: ${id}`],
    [/^(.+) · đã xác minh$/, (_, role) => `${tr(role)} · verified`],
    [
      /^([0-9.,]+) thao tác ghi dữ liệu nghiệp vụ$/,
      (_, n) => `${n} business data write operations`,
    ],
    [/^([0-9.,]+) phiên còn hiệu lực$/, (_, n) => `${n} active sessions`],
    [
      /^([0-9.,]+) bị khóa tạm · ([0-9.,]+) chưa đổi mật khẩu$/,
      (_, a, b) => `${a} temporarily locked · ${b} password change required`,
    ],
    [/^([0-9.,]+) tài khoản chưa từng đăng nhập$/, (_, n) => `${n} accounts never signed in`],
    [/^Hoạt động ([0-9.,]+) giờ qua$/, (_, h) => `Activity in the last ${h} hours`],
    [/^([0-9.,]+) giờ qua$/, (_, h) => `Last ${h} hours`],
    [/^Thu hồi phiên của (.+)$/, (_, name) => `Revoke session for ${name}`],
    [/^Đã thu hồi phiên của (.+)\.$/, (_, name) => `Revoked session for ${name}.`],
    [
      /^Còn thiếu ([0-9.,]+) ký tự \(cần ít nhất ([0-9.,]+)\)\.$/,
      (_, a, b) => `${a} more characters needed (minimum ${b}).`,
    ],
    [/^Đủ độ dài \(([0-9.,]+) ký tự\)\.$/, (_, n) => `Valid length (${n} characters).`],
    [/^Dài quá ([0-9.,]+) ký tự\.$/, (_, n) => `Exceeds ${n} characters.`],
    [/^Mật khẩu dài quá ([0-9.,]+) ký tự\.$/, (_, n) => `Password exceeds ${n} characters.`],
    [
      /^Mật khẩu cần ít nhất ([0-9.,]+) ký tự \(bạn mới nhập ([0-9.,]+) ký tự\)\.$/,
      (_, min, cur) => `Password requires at least ${min} characters (entered ${cur}).`,
    ],
    [
      /^Mật khẩu có ít nhất ([0-9.,]+) ký tự, bạn mới nhập ([0-9.,]+) ký tự\. Kiểm tra lại mật khẩu\.$/,
      (_, min, cur) =>
        `Passwords have at least ${min} characters; you entered ${cur}. Please check your password.`,
    ],
    [
      /^Mật khẩu hiện tại chưa đúng \(mật khẩu có ít nhất ([0-9.,]+) ký tự\)\.$/,
      (_, min) => `Current password is incorrect (minimum ${min} characters).`,
    ],
    [
      /^Mật khẩu hiện tại chưa đúng\. (.+)$/,
      (_, rest) => `Current password is incorrect. ${tr(rest)}`,
    ],
    [
      /^Mật khẩu quản trị của bạn chưa đúng \(mật khẩu có ít nhất ([0-9.,]+) ký tự\)\.$/,
      (_, min) => `Your admin password is incorrect (minimum ${min} characters).`,
    ],
    [
      /^Mật khẩu quản trị của bạn chưa đúng\. (.+)$/,
      (_, rest) => `Your admin password is incorrect. ${tr(rest)}`,
    ],
    [
      /^Tên đăng nhập hoặc mật khẩu chưa đúng, hoặc tài khoản đang bị khóa\. (.+)$/,
      (_, rest) => `Incorrect username or password, or account is locked. ${tr(rest)}`,
    ],

    // Customer / Profile / Navigation / Bulk / Batch
    [/^Xem hồ sơ phân tích (.+)$/, (_, code) => `View analytics profile ${code}`],
    [/^Xem hồ sơ (.+)$/, (_, code) => `View profile ${code}`],
    [/^Lô ([a-fA-F0-9-]+)$/, (_, id) => `Batch ${id}`],
    [/^Lượt lưu (.+)$/, (_, label) => `Saved ${tr(label)}`],
    [/^Tiến độ (.+)$/, (_, label) => `${tr(label)} progress`],
    [/^Mô hình (.+)$/, (_, name) => `${tr(name)} model`],
    [/^So sánh mô hình (.+)$/, (_, name) => `Model comparison (${tr(name)})`],
    [/^Số liệu sử dụng cập nhật lúc (.+)\.$/, (_, ts) => `Usage metrics updated at ${ts}.`],
    [/^Ánh xạ (.+)$/, (_, col) => `Map ${col}`],
    [/^Dòng CSV \(header = 1\) ([0-9.,]+)$/, (_, r) => `CSV row (header = 1) ${r}`],
    [/^Bản ghi JSON ([0-9.,]+)$/, (_, r) => `JSON record ${r}`],
    [/^Dòng ([0-9.,]+)(\s*·)?$/, (_, r, dot) => `Row ${r}${dot ?? ''}`],
    [/^· dòng ([0-9.,]+)$/, (_, r) => `· row ${r}`],
    [
      /^([0-9.,]+) dòng đủ điều kiện snapshot; ([0-9.,]+) dòng hợp lệ nhưng chưa đủ snapshot theo máy chủ\. Đầu vào hợp lệ cho một mô hình vẫn có thể thiếu các trường trong bộ 25\. Chưa có snapshot mới được xác nhận từ bước xem trước\.$/,
      (_, a, b) =>
        `${a} snapshot-eligible rows; ${b} valid rows still missing server snapshot fields. Valid input for one model may still lack fields from the 25-feature set. No new snapshots have been confirmed from preview.`,
    ],
    [
      /^Đang kiểm tra đầu vào: (.+)\.$/,
      (_, list) => `Validating input: ${list.split(', ').map(tr).join(', ')}.`,
    ],
    [
      /^Lọc khách hàng theo phân nhóm mới nhất trong kỳ: (.+)$/,
      (_, seg) => `Filtering customers by latest segment in period: ${tr(seg)}`,
    ],

    // Predictions, Segmentation, What-If
    [/^([+-]?[0-9.,]+) điểm %$/, (_, n) => `${n} pp`],
    [/^Kịch bản (.+)$/, (_, c) => `Scenario ${c}`],
    [/^Thay đổi ([0-9.,]+)$/, (_, n) => `Change ${n}`],
    [/^· kịch bản: (.+)$/, (_, v) => `· scenario: ${v}`],
    [/^Mức mua (.+)$/, (_, lvl) => `Purchase level: ${tr(lvl)}`],
    [/^Xác suất (.+)$/, (_, label) => `${tr(label)} probability`],
    [/^Tối thiểu ([0-9.,-]+)\.$/, (_, v) => `Minimum ${v}.`],
    [/^Tối đa ([0-9.,-]+)\.$/, (_, v) => `Maximum ${v}.`],
    [/^Không có dữ liệu \(null\) cho (.+)$/, (_, name) => `No data (null) for ${tr(name)}`],
    [/^Nhóm ([0-9]+) · bản ban đầu$/, (_, n) => `Cluster ${n} · legacy`],
    [/^Nhóm khách hàng ([0-9]+): (.+)$/, (_, n, rest) => `Customer group ${n}: ${tr(rest)}`],
    [/^Nhóm ([0-9]+): (.+)$/, (_, n, name) => `Cluster ${n}: ${tr(name)}`],
    [/^Nhóm ([0-9A-Za-z]+)$/, (_, n) => `Group ${n}`],
    [/^Cụm ([0-9]+)$/, (_, n) => `Cluster ${n}`],
    [/^Tâm (.+)$/, (_, seg) => `Centroid ${tr(seg)}`],
    [/^Tỷ trọng Cluster ([0-9]+)$/, (_, n) => `Cluster ${n} share`],
    [/^Trung bình cụm (.+)$/, (_, f) => `Cluster mean ${tr(f)}`],
    [/^Trung bình toàn tập (.+)$/, (_, f) => `Dataset mean ${tr(f)}`],
    [/^Trung bình trong phạm vi lọc: (.+)$/, (_, v) => `Filtered mean: ${tr(v)}`],
    [/^Cơ cấu mức mua của (.+?): (.+)$/, (_, seg, rest) => `Purchase level mix for ${tr(seg)}: ${tr(rest)}`],

    // Research, EDA, Model Lab, Insights, Cluster Report
    [/^([0-9.,]+) thuộc tính gốc$/, (_, n) => `${n} raw features`],
    [/^([0-9.,]+)–([0-9.,]+) lượt mua$/, (_, a, b) => `${a}–${b} purchases`],
    [/^> ([0-9.,]+) lượt mua$/, (_, n) => `> ${n} purchases`],
    [/^≤ ([0-9.,]+) lượt mua$/, (_, n) => `≤ ${n} purchases`],
    [/^([0-9.,]+) lần lặp × ([0-9.,]+) fold$/, (_, r, f) => `${r} repeats × ${f} folds`],
    [/^(.+) của từng lần chia$/, (_, m) => `${tr(m)} per split`],
    [/^Chênh lệch TB \(A − B\) · (.+)$/, (_, m) => `Mean difference (A − B) · ${tr(m)}`],
    [/^([0-9.,]+) · xiên ([0-9.,-]+)$/, (_, o, s) => `${o} · skew ${s}`],
    [/^([0-9.,]+) \/ ([0-9.,]+) bản ghi$/, (_, a, b) => `${a} / ${b} rows`],
    [/^\/([0-9.,]+) bản ghi$/, (_, n) => `/${n} rows`],
    [/^([0-9.,]+%?) tập train$/, (_, p) => `${p} of train set`],
    [/^([0-9.,]+) lần chạy lại$/, (_, n) => `${n} reruns`],
    [/^Phân bố (.+) theo phân khúc$/, (_, f) => `${tr(f)} distribution by segment`],
    [/^Phân phối (.+)$/, (_, f) => `${tr(f)} distribution`],
    [/^Mật độ (.+) × (.+)$/, (_, x, y) => `${tr(x)} × ${tr(y)} density`],
    [/^Tỷ lệ mua cao theo (.+)$/, (_, f) => `High purchase rate by ${tr(f)}`],
    [/^(.+) đạt ([0-9.,]+%?) ngưỡng$/, (_, f, p) => `${tr(f)} reaches ${p} of threshold`],
    [/^Còn ([0-9.,]+) hành vi khác dưới ngưỡng\.$/, (_, n) => `${n} more behaviors below threshold.`],
    [/^Đã đạt ngưỡng: (.+)\.$/, (_, list) => `Reached threshold: ${list.split(', ').map(tr).join(', ')}.`],
    [/^Cách (.+)$/, (_, d) => `Gap ${d}`],
    [
      /^Biểu đồ dùng 30 khoảng đều trong \[P0,5; P99,5\]; ([0-9.,]+) giá trị ngoài khoảng được gộp vào hai cột biên\.$/,
      (_, n) => `Chart uses 30 equal bins in [P0.5; P99.5]; ${n} extreme values are merged into the edge bins.`,
    ],
    [
      /^Huấn luyện ([0-9.,]+) · kiểm tra ([0-9.,]+) dòng$/,
      (_, a, b) => `Train ${a} · validation ${b} rows`,
    ],
    [
      /^K = ([0-9]+) cố định trước khi tính chỉ số · silhouette ([0-9.,]+) · Davies–Bouldin ([0-9.,]+)$/,
      (_, k, s, db) => `K = ${k} fixed before scoring · silhouette ${s} · Davies–Bouldin ${db}`,
    ],
    [/^K = ([0-9]+) \(đang dùng\)$/, (_, k) => `K = ${k} (active)`],
    [
      /^Ổn định qua ([0-9.,]+) lần chạy lại: ARI thấp nhất ([0-9.,]+)$/,
      (_, n, ari) => `Stability across ${n} reruns: lowest ARI ${ari}`,
    ],
    [
      /^Khác biệt có ý nghĩa thống kê ở mức 5%: (.+) tốt hơn\.$/,
      (_, who) => `Statistically significant at 5%: ${tr(who)} performs better.`,
    ],
    [
      /^Ma trận nhầm lẫn của phần được chấp nhận \(ngưỡng ([0-9.,]+%?)\)$/,
      (_, t) => `Confusion matrix of accepted subset (threshold ${t})`,
    ],
    [
      /^Ma trận nhầm lẫn trên ([0-9.,]+) bản ghi holdout$/,
      (_, n) => `Confusion matrix on ${n} holdout rows`,
    ],
    [/^Toàn bộ: ([0-9.,]+)$/, (_, v) => `Overall: ${v}`],
    [/^t = ([0-9.,-]+), bậc tự do ([0-9.,]+)$/, (_, t, df) => `t = ${t}, df = ${df}`],
    [
      /^(.+?): P5 (.+?) · Q1 (.+?) · trung vị (.+?) · Q3 (.+?) · P95 (.+?)$/,
      (_, lbl, p5, q1, med, q3, p95) =>
        `${tr(lbl)}: P5 ${p5} · Q1 ${q1} · median ${med} · Q3 ${q3} · P95 ${p95}`,
    ],
    [/^(.+?) · lần ([0-9]+): (.+)$/, (_, lbl, n, v) => `${tr(lbl)} · run ${n}: ${v}`],
    [/^(Ẩn|Hiện) (.+)$/, (_, verb, rest) => `${verb === 'Ẩn' ? 'Hide' : 'Show'} ${tr(rest)}`],
    [
      /^([0-9.,]+) bản ghi$/,
      (_, n) => `${n} records`,
    ],
    [
      /^Hiển thị ([0-9.,]+)–([0-9.,]+) \/ ([0-9.,]+)$/,
      (_, a, b, c) => `Showing ${a}–${b} of ${c}`,
    ],
    [
      /^Trang ([0-9.,]+) \/ ([0-9.,]+)$/,
      (_, a, b) => `Page ${a} / ${b}`,
    ],
  ];
}

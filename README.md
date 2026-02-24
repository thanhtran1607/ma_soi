# Ma Sói Online — Tài liệu chức năng

## Tổng quan

Trò chơi **Ma Sói (Werewolf)** phiên bản online, hỗ trợ chơi realtime nhiều người thông qua hệ thống phòng. Sử dụng **Next.js + Shadcn UI** cho giao diện và **Socket.IO + Express** cho server.

---

## 1. Quản lý Phòng

### 1.1 Tạo phòng
- Người tạo phòng nhập tên, hệ thống sinh **mã phòng 6 ký tự** ngẫu nhiên.
- Có thể chỉ định mình làm **Quản trò (QT)** — QT sẽ không được chia role.

### 1.2 Tham gia phòng
- Nhập mã phòng + tên để vào.
- Mỗi người chơi tự sinh **UUID** duy nhất lưu vào `localStorage`, gắn với mã phòng.
- Thoát ra rồi vào lại vẫn giữ đúng danh tính, tên và role đã được phân.

### 1.3 Cấu hình vai trò
- Trước khi bắt đầu, **QT** chọn từng vai trò và số lượng tương ứng.
- Hỗ trợ 3 nhóm vai trò: **Dân làng**, **Sói**, **Solo/Trung lập**.
- Khi bắt đầu game, role được xáo trộn ngẫu nhiên và chia cho người chơi (trừ QT).

### 1.4 Kết thúc & Chơi lại
- Khi game kết thúc, có nút **"Trở lại phòng"** — reset trạng thái game nhưng giữ nguyên người chơi và cấu hình vai trò.

---

## 2. Hệ thống Pha (Ngày / Đêm)

### 2.1 Pha Đêm
- QT chuyển sang pha đêm, hệ thống thông báo `"Đêm thứ X buông xuống..."`.
- Mỗi đêm sẽ reset: `pendingDeaths`, `nightActions`, `wolfKillTarget`, trạng thái bỏ phiếu.
- Hệ thống tự sinh **Thứ tự gọi đêm** dựa trên vai trò có trong game.

### 2.2 Pha Ngày
- Khi chuyển sang ngày, các `pendingDeaths` (người bị giết ban đêm) được áp dụng.
- Thông báo công khai ai đã chết / ai được hồi sinh.
- `dayCount` tăng lên 1.

---

## 3. Thứ tự Gọi Ban Đêm (Night Phase Order)

QT điều hành đêm theo từng bước, chuyển tiếp bằng nút **Trước / Tiếp**:

| Thứ tự | Bước | Mô tả |
|--------|------|-------|
| 1 | **Sói đặc biệt** | Gọi Sói đầu đàn / Sói con thức dậy trước để sói khác nhận biết |
| 2 | **Phe Sói** | Tất cả sói cùng thống nhất cắn 1 nạn nhân |
| 3 | **Bảo vệ** | Chọn 1 người bảo vệ, nếu trùng người bị cắn → không ai chết |
| 4 | **Phù thủy** | Biết ai bị cắn, quyết định dùng thuốc cứu / thuốc giết |
| 5 | **Sói nguyền** | Nếu bị cắn đêm nay → trở thành Sói |
| 6 | **Tiên tri** | Soi 1 người → biết Sói hay không |
| 7 | **Các vai trò khác** | Thầy tu, Đồ tể, Người gác đêm, Kẻ thổi sáo, Người vũ công, Giám ngục, Kẻ cướp, Thầy đồng, các Sói nâng cao... |
| 8 | **Cupid** | Chỉ đêm đầu tiên — ghép 2 người thành cặp đôi |
| 9 | **Cặp đôi thức dậy** | Chỉ đêm đầu tiên — cặp đôi nhận biết nhau |
| 10 | **Kết thúc đêm** | QT chuyển sang ngày |

### Quy tắc quan trọng:
- **Vai trò đã chết vẫn được gọi** trong thứ tự đêm (để giữ bí mật ai giữ vai trò nào).
- **Người chơi chỉ có thể hành động khi đúng lượt** — server kiểm tra step hiện tại, từ chối nếu chưa đến lượt.
- **Chat riêng với QT chỉ mở khi đúng lượt** của vai trò đó.

---

## 4. Hành động Ban Đêm (Auto-resolve)

Các hành động được tự động xử lý bởi server khi người chơi gửi, không cần QT trung gian để áp dụng.

### 4.1 Phe Sói

| Vai trò | Hành động | Chi tiết |
|---------|-----------|----------|
| **Ma Sói thường** | `wolf-kill` | Chọn 1 người để cắn. Thêm vào `pendingDeaths`. |
| **Sói đầu đàn** | `wolf-kill` | Như sói thường, có quyền quyết định cuối cùng. |
| **Sói con** | Không hành động riêng | Khi bị giết (treo cổ), đêm tới sói được cắn 2 người. |
| **Sói phù thủy** | `disable` | Vô hiệu hóa khả năng 1 người. |
| **Sói hóa sói** | `convert` | Hóa sói 1 dân làng. |
| **Sói thầy đồng** | `commune` | Giao tiếp với người chết, kiểm soát thông tin sai lệch. |
| **Sói câm lặng** | `wolf-kill` | Đi săn cùng sói, ban ngày hạn chế nói. |
| **Sói ẩn mình** | `stealth` | Ẩn mình tránh bị Tiên tri soi (có giới hạn số lần). |
| **Sói nguyền rủa** | `curse` | Nguyền rủa 1 vai trò phe dân mất khả năng. |
| **Sói nguyền** | Tự động | Nếu bị sói cắn → trở thành Sói. |
| **Người sói trắng** | `wolf-kill-wolf` | Cách đêm được giết 1 sói. Thắng khi sống sót cuối. |
| **Người sói hóa hình** | `disguise` | Giả dạng 1 người chết. |

### 4.2 Phe Dân

| Vai trò | Hành động | Chi tiết |
|---------|-----------|----------|
| **Dân làng** | Không | Quan sát, suy luận, thảo luận ban ngày. |
| **Bảo vệ** | `protect` | Bảo vệ 1 người/đêm. Không bảo vệ cùng người 2 đêm liền. Nếu trùng nạn nhân sói → cứu tự động. |
| **Tiên tri** | `soi` | Soi 1 người → nhận kết quả SÓI / KHÔNG PHẢI SÓI + tên role cụ thể (chỉ Tiên tri thấy). |
| **Phù thủy** | `witch` | Có 2 bình thuốc (cứu + giết). Biết ai bị sói cắn. Thuốc cứu: xóa nạn nhân khỏi `pendingDeaths`. Thuốc giết: thêm mục tiêu vào `pendingDeaths`. |
| **Thầy tu** | `bless` | Ban phước bảo vệ 1 người. Nếu người đó bị cắn → cứu tự động. |
| **Đồ tể** | `save` | Có 6 miếng thịt, mỗi lần dùng 1 miếng cứu 1 người. Nếu người đó bị cắn → cứu tự động. |
| **Người gác đêm** | `block` | Chặn tấn công tối đa 3 lần. Nếu mục tiêu bị cắn → chặn tự động. |
| **Thợ săn** | `shoot` | Nếu bị giết/treo cổ → bắn chết 1 người trước khi chết. |
| **Kẻ báo thù** | `revenge` | Nếu bị giết/treo cổ → kéo 1 người chết theo. |
| **Thầy đồng** | `commune` | Giao tiếp với người chết, có thể hồi sinh. Thấy chat của người chết. |
| **Giám ngục** | `imprison` | Giam giữ 2 người chơi / vô hiệu hóa khả năng. |
| **Người vũ công** | `dance` | Nhảy múa gián đoạn hành động sói/vai trò khác. |
| **Kẻ cướp** | `steal` | Cướp khả năng của 1 người. |
| **Chàng ngốc** | Không | Khi bị treo cổ: không chết, nhưng mất quyền bỏ phiếu. |
| **Già làng** | Tự động | Cần bị sói cắn 2 lần mới chết (có `livesRemaining`). |
| **Người hầu gái** | Không | Phục vụ nhân vật quan trọng. |
| **Kẻ say rượu** | Không | Gây hỗn loạn, bị hạn chế khả năng. |

### 4.3 Phe Solo / Trung lập

| Vai trò | Hành động | Chi tiết |
|---------|-----------|----------|
| **Cupid (Thần Tình Yêu)** | `pair` | Đêm đầu tiên ghép 2 người thành cặp đôi. Nếu 1 người chết → người kia chết theo. |
| **Kẻ thổi sáo** | `enchant` | Mỗi đêm ru ngủ 2 người. Thắng khi tất cả đều bị ru. |
| **Kẻ ăn trộm** | Không hành động đêm | Ban đầu chọn 1 trong 2 lá bài để hóa thân. |

---

## 5. Hệ thống Bỏ phiếu Ban Ngày

### 5.1 Quy trình
1. **QT mở phiên bỏ phiếu** (`start-vote`).
2. Người chơi còn sống chọn người muốn treo cổ hoặc **bỏ phiếu trắng** (`🏳️ Trắng`).
3. Bảng kiểm phiếu hiện realtime (ai bỏ cho ai, số phiếu, phiếu trắng).
4. **QT kết thúc bỏ phiếu** (`end-vote`) → hệ thống tự động kiểm phiếu.

### 5.2 Quy tắc kiểm phiếu
- **Phiếu trắng** (`__abstain`): được đếm riêng, không tính vào ứng viên bị treo.
- **Hoà phiếu** (≥2 người cùng số phiếu cao nhất): **Không ai bị treo cổ**.
- **Quy tắc đa số (>50%)**: Người dẫn đầu cần đạt **≥ majority** (= `floor(totalEligible / 2) + 1`) phiếu mới bị treo. Nếu không đủ → không ai bị treo.
- **Không có ai bỏ phiếu** (toàn phiếu trắng / không ai vote): Không ai bị treo.

### 5.3 Các chức năng QT khi bỏ phiếu
- **Mở bỏ phiếu**: Bắt đầu phiên mới.
- **Kết thúc bỏ phiếu**: Tự động kiểm phiếu + áp dụng kết quả.
- **Huỷ bỏ phiếu**: Huỷ phiên không tính.
- **Treo cổ trực tiếp**: QT chỉ định treo 1 người mà không cần bỏ phiếu.

### 5.4 Tương tác vai trò khi bị treo cổ

| Vai trò | Hiệu ứng |
|---------|-----------|
| **Chàng ngốc** | Không chết, nhưng mất quyền bỏ phiếu vĩnh viễn. |
| **Thợ săn** | Được chọn bắn 1 người trước khi chết. |
| **Kẻ báo thù** | Được chọn kéo 1 người chết theo. |
| **Sói con** | Đêm tới phe Sói được cắn 2 người. |
| **Cặp đôi Cupid** | Nếu 1 người bị treo → người kia cũng chết theo. |
| **Các vai trò khác** | Chết bình thường, lật thẻ: thông báo là SÓI hay DÂN + tên role. |

---

## 6. Hệ thống Chat

### 6.1 Kênh chat
| Kênh | Truy cập | Mô tả |
|------|----------|-------|
| **Chat Dân Làng** (public living) | Người sống, ban ngày | Thảo luận công khai. |
| **Chat Linh Hồn** (public dead) | Người chết | Người chết nói chuyện với nhau. |
| **Chat riêng QT** (private) | Player ↔ QT | Trao đổi hành động, báo cáo. |

### 6.2 Quy tắc
- **Ban đêm**: Chat công khai bị khoá (trừ QT).
- **Chat riêng QT**: Chỉ mở khi đúng lượt vai trò trong thứ tự đêm. Khi hết lượt → tab tự khoá.
- **Người sống** không thấy chat người chết (trừ **Thầy đồng** và **Sói thầy đồng**).
- QT luôn thấy mọi kênh chat.

---

## 7. Dashboard Quản Trò (GM)

### 7.1 Thông tin toàn cảnh
- Thấy **role của tất cả** người chơi.
- Thấy **tất cả hành động đêm** đã gửi (nightActions).
- Thấy **roleStates** (trạng thái bình thuốc, số mạng còn lại, v.v.).
- Thấy **cặp đôi Cupid**, **người bị targeted**.

### 7.2 Wizard Thứ tự Đêm
- Thanh tiến trình hiển thị bước hiện tại.
- Mini navigator để nhảy nhanh đến bước bất kỳ.
- Mỗi bước hiển thị: icon, tên vai trò, hướng dẫn, danh sách người chơi liên quan.
- Nút **Trước / Tiếp** để chuyển bước.

### 7.3 Tổng quan Hành động
- Bảng collapsible hiển thị tất cả người chơi có khả năng hành động.
- Hiện trạng thái: đã gửi hành động (✅), chờ (⏳), không có hành động (—).
- Hiện **indicator** khi ai bị targeted (ví dụ: `🐺 ← TênSói`).
- Hiện badge 💘 cho cặp đôi Cupid.

### 7.4 Hành động thủ công
- **Giết** 1 người chơi (trong chat riêng).
- **Hồi sinh** 1 người chơi.
- **Chuyển pha** Ngày ↔ Đêm.
- **Kết thúc game**.

---

## 8. Giao diện Người Chơi

### 8.1 Panel Hành động Đêm
- Khi **chưa đến lượt**: Hiện thông báo "🌙 Chưa đến lượt của bạn — hãy chờ..."
- Khi **đến lượt**: Hiện form hành động tương ứng với role (chọn mục tiêu, xác nhận).
- Khi **đã gửi**: Hiện kết quả (ví dụ Tiên tri thấy `🐺 LÀ SÓI (Sói đầu đàn)`).
- Có nút **Huỷ** để gửi lại.

### 8.2 Panel Bỏ phiếu
- Danh sách người chơi còn sống để chọn.
- Nút **🏳️ Trắng** để bỏ phiếu trắng (không chỉ định ai).
- Bảng kiểm phiếu realtime.
- Highlight phiếu đã chọn, bấm lại để đổi.

### 8.3 Thông tin cặp đôi
- Nếu là cặp đôi Cupid: hiện banner `💘 Cặp đôi với [tên] — nếu một người chết, người kia cũng chết theo`.

### 8.4 Thông báo
- `killed-tonight`: Người bị giết ban đêm nhận thông báo ngay (người khác phải chờ đến sáng).
- `cupid-paired`: Thông báo khi được ghép đôi.
- `hang-action-needed`: Thông báo khi bị treo cổ và cần thực hiện hành động cuối (Thợ săn / Kẻ báo thù).

---

## 9. Kỹ thuật

### 9.1 Stack công nghệ
| Thành phần | Công nghệ |
|------------|-----------|
| Frontend | Next.js 16 (App Router) + Shadcn UI + Tailwind CSS v4 |
| Backend | Node.js + Express + Socket.IO |
| State | Server-side in-memory (Map) |
| ID | UUID v4, lưu localStorage theo phòng |

### 9.2 Cơ chế Broadcast
- **GM** nhận `room-state` đầy đủ (roles, nightActions, roleStates, coupleUuids).
- **Player** nhận state đã sanitize (chỉ thấy role của mình, `myNightAction`, `myRoleState`).
- **Phù thủy** nhận thêm `wolfBiteVictim` (ai bị cắn) trong pha đêm.
- **Tất cả player** nhận `activeStepRoleNames` + `activeStepId` để biết khi nào đến lượt.

### 9.3 Cấu trúc thư mục
```
ma_soi/
├── ma_soi/                    # Frontend (Next.js)
│   ├── app/
│   │   ├── page.tsx           # Trang chủ (tạo/tham gia phòng)
│   │   └── room/[id]/page.tsx # Trang phòng chơi
│   ├── components/game/
│   │   ├── chat-panel.tsx     # Hệ thống chat
│   │   ├── night-action-panel.tsx  # Panel hành động đêm + GM wizard
│   │   ├── voting-panel.tsx   # Panel bỏ phiếu ban ngày
│   │   └── role-selector.tsx  # Chọn cấu hình role
│   └── lib/
│       ├── roles.ts           # Định nghĩa vai trò
│       ├── types.ts           # TypeScript interfaces
│       └── socket.ts          # Socket.IO client helper
└── server-socket-masoi/       # Backend (Socket.IO)
    └── index.js               # Toàn bộ logic server
```

---

## 10. Danh sách Vai trò

### Phe Dân Làng (🛡️)
| Vai trò | Phe | Mô tả |
|---------|-----|-------|
| Dân làng | Thiện | Không có khả năng đặc biệt, suy luận tìm Sói. |
| Bảo vệ | Thiện | Mỗi đêm bảo vệ 1 người (không lặp liên tiếp). |
| Người gác đêm | Thiện | Chặn tấn công sói tối đa 3 lần. |
| Đồ tể | Thiện | 6 miếng thịt, mỗi miếng cứu 1 người. |
| Thầy tu | Thiện | Ban phước bảo vệ 1 người mỗi đêm. |
| Thợ săn | Thiện | Bị giết → bắn chết 1 người theo. |
| Tiên tri | Thiện | Soi 1 người mỗi đêm → biết phe + tên role. |
| Thầy đồng | Trung lập | Giao tiếp người chết, có thể hồi sinh. |
| Giám ngục | Trung lập | Giam 2 người, nghe lén hoặc vô hiệu hóa. |
| Kẻ báo thù | Trung lập | Bị giết → kéo 1 người chết theo. |
| Chàng ngốc | Trung lập | Bị treo cổ → không chết, mất quyền vote. |
| Người vũ công | Trung lập | Gián đoạn hành động vai trò khác. |
| Người hầu gái | Trung lập | Phục vụ nhân vật quan trọng. |
| Kẻ cướp | Trung lập | Cướp khả năng người khác. |
| Kẻ say rượu | Trung lập | Gây hỗn loạn, bị hạn chế khả năng. |

### Phe Sói (🐺)
| Vai trò | Phe | Mô tả |
|---------|-----|-------|
| Ma Sói thường | Ác | Cơ bản, cắn 1 người mỗi đêm. |
| Sói đầu đàn | Ác | Quyết định cuối khi sói phân vân. |
| Sói con | Ác | Bị giết → đêm sau sói cắn 2 người. |
| Sói nguyền | Ác | Dân ban đầu, bị cắn thành Sói. |
| Sói phù thủy | Ác | Vô hiệu hóa khả năng 1 người. |
| Sói hóa sói | Ác | Hóa sói 1 dân làng. |
| Sói thầy đồng | Ác | Giao tiếp người chết, kiểm soát thông tin sai. |
| Sói câm lặng | Ác | Đi săn cùng sói, ban ngày hạn chế nói. |
| Sói ẩn mình | Ác | Tránh bị Tiên tri soi (giới hạn lần). |
| Sói nguyền rủa | Ác | Nguyền rủa vai trò phe dân mất khả năng. |

### Phe Solo / Trung lập (⚡)
| Vai trò | Phe | Mô tả |
|---------|-----|-------|
| Cupid (Thần Tình Yêu) | Trung lập | Đêm 1 ghép 2 người, 1 chết kia cũng chết. |
| Phù thủy | Trung lập | 1 thuốc cứu + 1 thuốc giết. Biết ai bị cắn. |
| Kẻ thổi sáo | Trung lập | Ru ngủ 2 người/đêm, thắng khi tất cả bị ru. |
| Kẻ ăn trộm | Trung lập | Chọn 1 trong 2 lá bài để hóa thân. |
| Già làng | Trung lập | Bị sói cắn 2 lần mới chết. |
| Người sói trắng | Ác | Đi cùng sói, cách đêm giết 1 sói. Thắng khi sống sót cuối. |
| Người sói hóa hình | Trung lập | Giả dạng 1 người chết. |

---

## 11. Sơ đồ Luồng Game

```
Tạo phòng → Cấu hình role → Bắt đầu game
    ↓
  ĐÊM 1:  QT gọi từng vai trò theo thứ tự
    │      Người chơi hành động khi đúng lượt
    │      Server auto-resolve hành động
    ↓
  NGÀY 1:  Thông báo ai chết đêm qua
    │      Chat công khai mở
    │      Bỏ phiếu treo cổ (phiếu trắng / chọn người)
    │      Kiểm phiếu: hoà → không treo / đa số >50% → treo
    │      Xử lý role đặc biệt khi treo cổ
    ↓
  ĐÊM 2:  Lặp lại...
    ↓
  ... cho đến khi QT kết thúc game
    ↓
  Kết thúc → Trở lại phòng (giữ người chơi + config)
```

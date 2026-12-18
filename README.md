# Glory MESP

Frontend Angular và PrimeNG nằm tại `apps/web`, còn backend NestJS và TypeORM nằm tại `apps/api`. Npm quản lý các ứng dụng trong `apps/*` bằng một `package-lock.json` ở gốc. Node.js 24 LTS là nền tảng chung cho Angular 21 và NestJS 12.

## Cài đặt

Dùng Node.js 24.21.0 và npm 11.19.0. Nếu dùng nvm, chạy `nvm install` và `nvm use` từ thư mục gốc sau khi clone.

```sh
git clone https://github.com/trancuongITUS/glory-mesp.git
cd glory-mesp
npm ci
```

Chạy `npm run build`, `npm run lint` và `npm test` ở gốc để kiểm tra cả hai workspace.

## Khởi động backend

File mẫu dùng database `mesp-local` và user `postgres`. Nếu chưa có `apps/api/.env`, sao chép file mẫu rồi điền `POSTGRES_PASSWORD` bằng mật khẩu dành riêng cho PostgreSQL local. Có thể tạo mật khẩu bằng `openssl rand -hex 32`. Git bỏ qua file `.env`.

```sh
cp apps/api/.env.example apps/api/.env
```

### PostgreSQL bằng Docker Compose

Nếu máy có Docker Compose, dùng database được định nghĩa trong [compose.yaml](compose.yaml). Compose đọc biến môi trường từ file của backend, map PostgreSQL ra `127.0.0.1:5433`, và chỉ báo sẵn sàng sau khi `pg_isready` thành công.

```sh
docker compose --env-file apps/api/.env up -d --wait db
npm run migration:run -w mesp-api
npm run start:api
```

### PostgreSQL cài trực tiếp trên máy

Có thể dùng PostgreSQL cài trực tiếp trên máy. Tạo database `mesp-local` với chủ sở hữu `postgres`, rồi đặt `POSTGRES_PORT` và `POSTGRES_PASSWORD` theo cụm PostgreSQL bạn dùng. Chọn một trong hai cách chạy PostgreSQL cho cùng cổng.

Chạy migration và kiểm tra trạng thái bằng các script TypeORM của workspace:

```sh
npm run migration:run -w mesp-api
npm run migration:show -w mesp-api
```

Migration baseline tạo lịch sử migration. Migration tiền tệ tạo bảng `currencies` và khởi tạo VND, USD, JPY. Migration khách hàng tạo bảng `customers` rỗng. Migration `CreateUnitsOfMeasure1797379200000` tạo bảng `units_of_measure` với 15 đơn vị có sẵn và UUID cố định. Migration `CreateDeliveryAddresses1797465600000` tạo bảng `delivery_addresses` rỗng, liên kết từng địa chỉ với khách hàng qua UUID. Lệnh `npm run migration:revert -w mesp-api` hoàn tác migration gần nhất và xóa bảng cùng dữ liệu của migration đó. Chỉ kiểm thử hoàn tác trên database thử riêng.

Chạy backend ở chế độ watch bằng `npm run start:api`. Endpoint `GET http://localhost:3000/api/health` trả HTTP 200 khi backend và PostgreSQL hoạt động, hoặc HTTP 503 khi health check thất bại.

Các lệnh kiểm tra của backend có thể chạy độc lập hoặc qua workspace:

```sh
npm run build -w mesp-api
npm run lint -w mesp-api
npm test -w mesp-api
```

### Kiểm thử tích hợp danh mục

Tạo một database PostgreSQL riêng có collation ICU với schema `public` trống và tên kết thúc bằng `_test`. Bốn bộ kiểm thử tiền tệ, khách hàng, đơn vị tính và địa chỉ giao hàng chạy tuần tự trên cùng database, kiểm tra migration, HTTP và tranh chấp giữa các giao dịch. Mỗi bộ giữ khóa advisory và chỉ dọn các bảng do nó tạo. Cấu hình test dùng đủ năm biến bên dưới. Bộ test dừng nếu thiếu biến, tên database trùng với cấu hình ứng dụng hoặc schema `public` đã có dữ liệu hay cấu trúc.

```sh
export TEST_POSTGRES_HOST=127.0.0.1
export TEST_POSTGRES_PORT=5433
export TEST_POSTGRES_DB=mesp_catalogue_test
export TEST_POSTGRES_USER=postgres
# Đặt TEST_POSTGRES_PASSWORD theo mật khẩu của database thử.
npm run test:integration -w mesp-api
```

Danh mục dùng collation ICU `und-x-icu` trong PostgreSQL để tìm tên tiếng Việt không phân biệt hoa thường. Bộ kiểm thử chạy được trên PostgreSQL 19 của Homebrew có ICU.

## Chạy frontend

```sh
npm run start:web
```

Mở [http://localhost:4200](http://localhost:4200). Ứng dụng chuyển đến `/preview`, nơi hiển thị design system. Chọn **Tiền tệ**, **Khách hàng** hoặc **Đơn vị tính** trong menu. Có thể mở trực tiếp `/master-data/currencies`, `/master-data/customers` và `/master-data/units-of-measure`.

Bản build production nằm tại `apps/web/dist/mesp-web/browser`. Máy chủ cần chuyển tiếp `/api` sang NestJS trước khi áp dụng SPA fallback về `index.html` cho các đường dẫn Angular như `/preview` và `/master-data/units-of-measure`.

## Địa chỉ backend

| Cấu hình Angular | URL mặc định | Tệp cấu hình |
| --- | --- | --- |
| `development` qua `npm run start:web` | `http://localhost:3000/api` | [environment.development.ts](apps/web/src/environments/environment.development.ts) |
| `production` qua `npm run build` | `/api` cùng origin với frontend | [environment.ts](apps/web/src/environments/environment.ts) |

Sửa `apiBaseUrl` trong tệp tương ứng trước khi build cho môi trường đó. Với mặc định production, máy chủ cần chuyển tiếp `/api` đến NestJS. Nếu frontend gọi backend ở origin khác, cấu hình CORS ở backend để cho phép origin frontend. URL được đóng gói cùng mã frontend và chỉ dùng cho giá trị công khai.

Client danh mục gọi `/api/currencies`, `/api/customers` và `/api/units-of-measure` cùng origin. `npm run start:web` chuyển `/api/**` tới `http://127.0.0.1:3000` qua [proxy dev](apps/web/proxy.conf.json). Hai endpoint ghi tiền tệ hiện chưa có kiểm soát quyền. Chỉ mở quyền ghi cho người dùng thực sau khi hoàn thành và kiểm tra MESP-27.

## API khách hàng (MESP-16)

| Phương thức và đường dẫn | Hành vi |
| --- | --- |
| `GET /api/customers` | Liệt kê theo mã. Dùng `q` để tìm chuỗi con trong mã hoặc tên và `active=true\|false` để lọc trạng thái. Bỏ `active` để xem cả hai trạng thái. |
| `GET /api/customers/:id` | Đọc hồ sơ theo UUID, kể cả khách đã ngừng sử dụng. |
| `POST /api/customers` | Tạo với `code`, `name` và `isActive` tùy chọn, mặc định là `true`. |
| `PATCH /api/customers/:id` | Sửa một hoặc nhiều trường `code`, `name` và `isActive`. Đổi trạng thái giữ nguyên UUID. |

Phản hồi trả về `id`, `code`, `name`, `isActive` và `codeLocked`. Mã được cắt khoảng trắng, viết hoa và giới hạn 2.048 byte UTF-8 sau chuẩn hóa để lưu trong chỉ mục duy nhất. Tên được cắt khoảng trắng và giữ nguyên kiểu chữ. Hai khách hàng có thể trùng tên.

Ghi khách hàng dùng cờ local riêng `MESP_CUSTOMER_LOCAL_WRITES`. Xem thiết lập bên dưới.

Khi tích hợp giá riêng và lưu nháp, gọi `CustomerService.markUsed(manager, id, expectedCode)` trong cùng giao dịch ghi tham chiếu. Dùng chung thứ tự khóa khách hàng rồi tiền tệ trong cả hai nghiệp vụ. Lần ghi thành công đầu tiên khóa mã. Hồ sơ vẫn có thể sửa tên và trạng thái.

### Dữ liệu mẫu local

Sau khi chạy migration, dùng script độc lập để thêm 15 khách hàng mã `DEMO-KH-001` đến `DEMO-KH-015`. Danh sách hiển thị 10 hồ sơ mỗi trang khi có nhiều hơn 10 kết quả. Script bỏ qua mã đã tồn tại nên chạy lại giữ nguyên các chỉnh sửa của bạn.

```sh
npm run seed:customers -w mesp-api
```

## Địa chỉ giao hàng (MESP-17)

Trên trang **Khách hàng**, chọn **Địa chỉ giao** tại dòng khách để mở bảng bên. Mỗi địa chỉ có UUID riêng nên một khách có thể lưu nhiều điểm trùng nội dung. Người nhận và liên hệ là văn bản tùy chọn. Khách đã ngừng sử dụng vẫn tra cứu được địa chỉ. Khi khách hoạt động trở lại, mỗi địa chỉ giữ trạng thái trước đó. Thêm địa chỉ vẫn cho phép sửa mã khách nếu mã chưa được sử dụng trong nghiệp vụ khác.

Các đường dẫn dưới đây dùng gốc `/api/customers/:customerId/delivery-addresses`.

| Phương thức | Hành vi |
| --- | --- |
| `GET` | Sắp theo địa chỉ rồi UUID. Dùng `q` để tìm trong địa chỉ, người nhận hoặc liên hệ và `active=true\|false` để lọc trạng thái. Bỏ `active` để xem cả hai trạng thái. |
| `GET ?selectable=true` | Trả các địa chỉ hoạt động nếu khách đang hoạt động. Trả mảng rỗng nếu khách đã ngừng. Kết hợp `active=false` trả HTTP 400. Sales chọn địa chỉ khi lập đơn ở MESP-11. |
| `GET /:id` | Đọc đúng cặp UUID khách hàng và địa chỉ, kể cả khi một trong hai đã ngừng. |
| `POST` | Tạo với `address` bắt buộc. `recipientName`, `contactInfo` và `isActive` là tùy chọn, mặc định trạng thái hoạt động. |
| `PATCH /:id` | Sửa ít nhất một trường trong `address`, `recipientName`, `contactInfo`, `isActive`. Dùng `null` để xóa người nhận hoặc liên hệ. |

Phản hồi địa chỉ gồm `id`, `customerId`, `address`, `recipientName`, `contactInfo`, `isActive`. Khách hoặc cặp UUID không tồn tại trả HTTP 404. Ghi cho khách đã ngừng trả HTTP 409 với mã `CUSTOMER_INACTIVE`.

Toàn bộ API địa chỉ, kể cả GET, cần `MESP_CUSTOMER_LOCAL_WRITES=true` trên backend local. MESP-27 sẽ bổ sung quyền xem và ghi cho môi trường chia sẻ. Khi tích hợp xác nhận đơn ở MESP-12, kiểm tra lại địa chỉ trong giao dịch, khóa khách hàng trước rồi đến địa chỉ và lưu bản chụp cùng giao dịch xác nhận.

## Đơn vị tính (MESP-14)

| Phương thức và đường dẫn | Hành vi |
| --- | --- |
| `GET /api/units-of-measure` | Sắp theo mã. Dùng `q` để tìm trong mã hoặc tên và `active=true\|false` để lọc trạng thái. Bỏ `active` để xem cả hai trạng thái. |
| `GET /api/units-of-measure/:id` | Đọc theo UUID, kể cả đơn vị đã ngừng. |
| `POST /api/units-of-measure` | Tạo đơn vị người dùng với `code`, `name` và `isActive` tùy chọn, mặc định là `true`. |
| `PATCH /api/units-of-measure/:id` | Sửa các trường thay đổi trong `code`, `name`, `isActive`. Đổi trạng thái giữ nguyên UUID. |

Phản hồi gồm `id`, `code`, `name`, `isActive`, `isBuiltIn` và `codeLocked`. Mã được cắt khoảng trắng, viết hoa, giới hạn 2.048 byte UTF-8 sau chuẩn hóa và duy nhất trên mọi nguồn, trạng thái. Ví dụ, có thể tự thêm `CAI`, `BO`, `HOP`, `THUNG`. Mã, tên và trạng thái của 15 đơn vị có sẵn chỉ đọc.

Khi lưu SKU trong MESP-15, gọi `UnitOfMeasureService.markUsed(manager, selections)` một lần trong giao dịch lưu SKU. Khi tạo, truyền cả hai vai trò. Khi sửa, truyền những vai trò đổi đơn vị. Mỗi lựa chọn gồm `id` và `expectedCode`. Service khóa các dòng theo thứ tự UUID, kiểm tra lại mã và trạng thái, rồi ghi lần sử dụng đầu của đơn vị người dùng. Khi giao dịch commit, mã được khóa vĩnh viễn. Đổi tên, ngừng và kích hoạt lại vẫn được phép. Giao dịch rollback giữ mã chưa dùng ở trạng thái mở.

### Bật ghi danh mục trên máy local

Đặt `NODE_ENV=development` và `MESP_UOM_LOCAL_WRITES=true` trong `apps/api/.env` để thử thêm/sửa đơn vị tính. Đặt `MESP_CUSTOMER_LOCAL_WRITES=true` để mở ghi khách hàng và truy cập API địa chỉ giao hàng. Khi ít nhất một cờ có hiệu lực, backend chỉ lắng nghe tại `127.0.0.1`. Cả hai cờ mặc định tắt, chỉ có hiệu lực trong `development` hoặc `test`. Các thao tác được bảo vệ trả HTTP 403 khi cờ tương ứng bị tắt. MESP-27 phụ trách quyền đọc và ghi cho người dùng thực.

## Đóng góp

Repo public và dùng `main` làm nhánh mặc định. Trong giai đoạn khởi tạo, người có quyền ghi có thể đẩy commit trực tiếp lên `main` sau khi chạy build, lint và test. GitHub chặn force-push và thao tác xóa nhánh `main`. Khi cần review, tạo nhánh riêng, mở pull request vào `main` và chờ review trước khi merge. Người không có quyền ghi có thể fork repo và gửi pull request từ fork.

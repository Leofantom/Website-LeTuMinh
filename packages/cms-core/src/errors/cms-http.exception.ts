import { HttpException } from '@nestjs/common'
import { cmsHttpStatusOf, type CmsErrorCode } from '@mini-cms/contracts'

const DEFAULT_MESSAGES: Record<CmsErrorCode, string> = {
  CMS_VALIDATION_FAILED: 'Dữ liệu gửi lên không hợp lệ',
  CMS_INVALID_BLOCK_TYPE: 'Loại block không tồn tại',
  CMS_CONTENT_TYPE_NOT_ALLOWED: 'Loại nội dung không được phép trong block này',
  CMS_CONTENT_SCHEMA_INVALID: 'Nội dung không đúng định dạng',
  CMS_ICON_INVALID: 'Biểu tượng không hợp lệ',
  CMS_REORDER_MISMATCH: 'Danh sách sắp xếp không khớp',
  CMS_MEDIA_TYPE_NOT_ALLOWED: 'Định dạng tệp không được phép',
  CMS_MEDIA_PRESET_INVALID: 'Preset media không tồn tại',
  CMS_MEDIA_KEY_INVALID: 'Object key không hợp lệ',
  CMS_UNAUTHENTICATED: 'Chưa đăng nhập',
  CMS_PREVIEW_TOKEN_EXPIRED: 'Link xem trước không hợp lệ hoặc đã hết hạn',
  CMS_FORBIDDEN: 'Không có quyền thực hiện thao tác này',
  CMS_PAGE_FIXED: 'Trang cố định không thể tạo, xoá hoặc đổi slug',
  CMS_PAGE_NOT_FOUND: 'Không tìm thấy trang',
  CMS_BLOCK_NOT_FOUND: 'Không tìm thấy block',
  CMS_CONTENT_NOT_FOUND: 'Không tìm thấy nội dung',
  CMS_MEDIA_NOT_FOUND: 'Không tìm thấy tệp',
  CMS_SLUG_TAKEN: 'Slug đã được sử dụng',
  CMS_BLOCK_KEY_TAKEN: 'Block key đã tồn tại trong trang',
  CMS_PAGE_MUST_UNPUBLISH_FIRST: 'Cần huỷ xuất bản trước khi xoá trang',
  CMS_PAGE_INVALID_TRANSITION: 'Không thể chuyển trạng thái trang',
  CMS_BLOCK_CONTENT_LIMIT: 'Block đã đạt số lượng nội dung tối đa',
  CMS_MEDIA_TOO_LARGE: 'Tệp vượt quá dung lượng cho phép',
  CMS_INTERNAL_ERROR: 'Đã có lỗi xảy ra, vui lòng thử lại',
  CMS_MEDIA_PRESIGN_FAILED: 'Không tạo được link tải lên',
  CMS_MEDIA_RESIZE_UPLOAD_FAILED: 'Không xử lý được ảnh',
}

export interface CmsErrorBody {
  code: CmsErrorCode
  message: string
  details?: unknown
}

export class CmsHttpException extends HttpException {
  readonly code: CmsErrorCode

  constructor(code: CmsErrorCode, options: { message?: string; details?: unknown } = {}) {
    const body: CmsErrorBody = { code, message: options.message ?? DEFAULT_MESSAGES[code] }
    if (options.details !== undefined) body.details = options.details
    super(body, cmsHttpStatusOf(code))
    this.code = code
  }

  override getResponse(): CmsErrorBody {
    return super.getResponse() as CmsErrorBody
  }
}

export const cmsError = (code: CmsErrorCode, details?: unknown) =>
  new CmsHttpException(code, details === undefined ? {} : { details })

export const defaultMessageOf = (code: CmsErrorCode) => DEFAULT_MESSAGES[code]

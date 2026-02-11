// این کلاس پایه برای تمام خطاهای قابل پیش‌بینی در اپلیکیشن ماست
class AppError extends Error {
    constructor(message, statusCode) {
      super(message);
      this.statusCode = statusCode;
      // این فیلد برای تفکیک خطاهای عملیاتی (مثل ورودی اشتباه کاربر)
      // از باگ‌های واقعی و پیش‌بینی‌نشده در کد است
      this.isOperational = true; 
  
      Error.captureStackTrace(this, this.constructor);
    }
  }
  
  // خطای مشخص برای درخواست‌های نامعتبر (Validation Errors)
  export class BadRequestError extends AppError {
    constructor(message = 'Bad Request', errors) {
      super(message, 400);
      this.errors = errors; // آرایه‌ای از خطاهای ولیدیشن
    }
  }
  
  // ✅ FIX: کلاس NotFoundError را اضافه و export می‌کنیم
  // این خطا برای زمانی است که یک منبع (مثل محصول) پیدا نمی‌شود
  export class NotFoundError extends AppError {
      constructor(message = 'Resource not found') {
          super(message, 404);
      }
  }
  
  // می‌توانید خطاهای دیگری هم در اینجا اضافه کنید
  export class UnauthorizedError extends AppError {
      constructor(message = 'Authentication failed') {
          super(message, 401);
      }
  }
import * as userService from '@ghaem-plastic/identity-logic/core/user.service.js';

// کنترلر برای گرفتن تنظیمات
export const getUserSettings = async (req, res, next) => {
  try {
    // از سرویس می‌خواهیم اطلاعات کاربر را بر اساس ID موجود در توکن پیدا کند
    const userSettings = await userService.findUserByIdForProfile(req.user.userId);
    if (!userSettings) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(200).json({ success: true, settings: userSettings });
  } catch (error) {
    next(error);
  }
};

// کنترلر برای آپدیت تنظیمات
export const updateUserSettings = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const updates = req.body; // داده‌های جدید از فرانت‌اند

    // داده‌های جدید را به سرویس پاس می‌دهیم تا در دیتابیس ذخیره شوند
    const updatedUser = await userService.updateUserSettings(userId, updates);
    res.status(200).json({ success: true, settings: updatedUser });
  } catch (error) {
    next(error);
  }
};





export const handleSendPhoneVerificationOtp = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { phone } = req.body;
    
    // منطق امنیتی به سرویس سپرده می‌شود
    await userService.sendVerificationOtpForCheckout(userId, phone);

    // پاسخ همیشه موفقیت‌آمیز است تا از استعلام جلوگیری شود
    res.status(200).json({ success: true, message: 'Verification code sent.' });
  } catch (error) {
    next(error);
  }
};

export const handleVerifyPhoneOtp = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { phone, code } = req.body;
    
    const updatedUser = await userService.verifyAndAddPhoneToUser(userId, phone, code);

    res.status(200).json({ success: true, message: 'Phone number verified successfully.', user: updatedUser });
  } catch (error) {
    next(error);
  }
};
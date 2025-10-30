
import React, { useState, useEffect } from 'react';
import Header from '../../components/ui/Header';
import Icon from '../../components/AppIcon';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import CustomerMetricsCard from './components/CustomerMetricsCard';
import CustomerSegmentChart from './components/CustomerSegmentChart';
import CustomerJourneyFlow from './components/CustomerJourneyFlow';
import CustomerActivityFeed from './components/CustomerActivityFeed';
import CustomerBehaviorHeatmap from './components/CustomerBehaviorHeatmap';
import PredictiveAnalytics from './components/PredictiveAnalytics';
import CohortAnalysis from './components/CohortAnalysis';
import { customerApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

const CustomerIntelligenceHub = () => {
  // 🔌 اتصال به API
  const { data: dashboardData, loading, error, refetch } = useDashboard(customerApi.getDashboard);
  
  const [selectedSegment, setSelectedSegment] = useState('همه');
  const [selectedLifecycleStage, setSelectedLifecycleStage] = useState('همه');
  const [selectedAcquisitionChannel, setSelectedAcquisitionChannel] = useState('همه');
  const [selectedTimeframe, setSelectedTimeframe] = useState('30 روز');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  // داده‌های تقلبی برای معیارهای مشتری (fallback for missing API data)
  const customerMetrics = dashboardData?.segments || [
    {
      title: "ارزش طول عمر مشتری",
      value: "۲,۸۵۰,۰۰۰ IRR",
      change: "+۱۲.۵٪",
      changeType: "positive",
      icon: "DollarSign",
      color: "bg-success",
      subtitle: "میانگین در تمام بخش‌ها"
    },
    {
      title: "نرخ ریزش",
      value: "۳.۲٪",
      change: "-۰.۸٪",
      changeType: "positive",
      icon: "UserX",
      color: "bg-error",
      subtitle: "نرخ ریزش ماهانه"
    },
    {
      title: "هزینه جذب مشتری",
      value: "۴۲۵,۰۰۰ IRR",
      change: "-۵.۲٪",
      changeType: "positive",
      icon: "UserPlus",
      color: "bg-primary",
      subtitle: "هزینه برای هر مشتری جدید"
    },
    {
      title: "نرخ حفظ",
      value: "۸۷.۳٪",
      change: "+۲.۱٪",
      changeType: "positive",
      icon: "Users",
      color: "bg-accent",
      subtitle: "حفظ ۱۲ ماهه"
    },
    {
      title: "رضایت مشتری",
      value: "۴.۶/۵.۰",
      change: "+۰.۲",
      changeType: "positive",
      icon: "Star",
      color: "bg-warning",
      subtitle: "میانگین امتیاز"
    }
  ];

  // داده‌های تقلبی برای بخش‌های مشتری
  const segmentData = [
    { name: "مشتریان ویژه", value: 1250, color: "#0066CC" },
    { name: "مشتریان عادی", value: 3800, color: "#00D4AA" },
    { name: "مشتریان جدید", value: 2100, color: "#ED8936" },
    { name: "مشتریان در معرض خطر", value: 650, color: "#F56565" },
    { name: "مشتریان غیرفعال", value: 420, color: "#9F7AEA" }
  ];

  // داده‌های تقلبی برای سفر مشتری
  const journeyData = {
    totalCustomers: 125000,
    stages: [
      {
        name: "آگاهی",
        customers: 125000,
        conversionRate: 100,
        avgTimeSpent: "۲.۵ روز",
        keyActions: ["بازدید وب‌سایت", "شبکه‌های اجتماعی", "جستجو"],
        dropoffReasons: [
          { reason: "رقابت بالا", percentage: 35 },
          { reason: "حساسیت به قیمت", percentage: 28 },
          { reason: "عدم اعتماد", percentage: 22 }
        ]
      },
      {
        name: "علاقه",
        customers: 87500,
        conversionRate: 70,
        avgTimeSpent: "۴.۲ روز",
        keyActions: ["مشاهده محصول", "عضویت در خبرنامه", "مقایسه"],
        dropoffReasons: [
          { reason: "فرآیند پیچیده", percentage: 42 },
          { reason: "عدم وجود ویژگی", percentage: 31 },
          { reason: "تجربه کاربری ضعیف", percentage: 18 }
        ]
      },
      {
        name: "در نظر گرفتن",
        customers: 52500,
        conversionRate: 60,
        avgTimeSpent: "۷.۸ روز",
        keyActions: ["اضافه کردن به سبد", "خواندن نظرات", "تماس با پشتیبانی"],
        dropoffReasons: [
          { reason: "هزینه حمل‌ونقل", percentage: 38 },
          { reason: "مشکلات پرداخت", percentage: 29 },
          { reason: "زمان تحویل", percentage: 24 }
        ]
      },
      {
        name: "خرید",
        customers: 31500,
        conversionRate: 60,
        avgTimeSpent: "۱.۲ روز",
        keyActions: ["پرداخت", "تأیید سفارش"],
        dropoffReasons: [
          { reason: "مشکلات فنی", percentage: 45 },
          { reason: "تردید لحظه آخر", percentage: 32 },
          { reason: "یافتن پیشنهاد بهتر", percentage: 23 }
        ]
      },
      {
        name: "حفظ",
        customers: 25200,
        conversionRate: 80,
        avgTimeSpent: "۳۰+ روز",
        keyActions: ["خرید مجدد", "ایجاد حساب", "برنامه وفاداری"],
        dropoffReasons: [
          { reason: "نارضایتی از محصول", percentage: 41 },
          { reason: "پشتیبانی ضعیف", percentage: 33 },
          { reason: "تغییر به رقیب", percentage: 26 }
        ]
      },
      {
        name: "حمایت",
        customers: 15120,
        conversionRate: 60,
        avgTimeSpent: "۹۰+ روز",
        keyActions: ["ارجاع", "نظر دادن", "اشتراک‌گذاری در شبکه‌های اجتماعی"],
        dropoffReasons: [
          { reason: "عدم انگیزه", percentage: 48 },
          { reason: "کاهش تجربه", percentage: 35 },
          { reason: "محدودیت زمانی", percentage: 17 }
        ]
      }
    ]
  };

  // داده‌های تقلبی برای فعالیت‌های اخیر
  const recentActivities = [
    {
      id: 1,
      customerName: "علی احمدی",
      type: "خرید",
      description: "خرید محصولات پلاستیکی به ارزش ۲,۵۰۰,۰۰۰ ریال",
      value: "۲,۵۰۰,۰۰۰ IRR",
      location: "تهران",
      timestamp: new Date(Date.now() - 300000)
    },
    {
      id: 2,
      customerName: "فاطمه رضایی",
      type: "پشتیبانی",
      description: "درخواست پشتیبانی برای مشکل تحویل سفارش",
      timestamp: new Date(Date.now() - 600000)
    },
    {
      id: 3,
      customerName: "محمد کریمی",
      type: "نظر",
      description: "ثبت نظر ۵ ستاره برای محصول ظروف پلاستیکی",
      value: "۵ ستاره",
      timestamp: new Date(Date.now() - 900000)
    },
    {
      id: 4,
      customerName: "زهرا محمدی",
      type: "ورود",
      description: "ورود به حساب کاربری از طریق موبایل",
      location: "اصفهان",
      timestamp: new Date(Date.now() - 1200000)
    },
    {
      id: 5,
      customerName: "حسن علوی",
      type: "ارجاع",
      description: "معرفی ۳ مشتری جدید از طریق برنامه ارجاع",
      value: "۳ معرفی",
      timestamp: new Date(Date.now() - 1500000)
    },
    {
      id: 6,
      customerName: "مریم صادقی",
      type: "اشتراک",
      description: "تمدید اشتراک ویژه برای یک سال",
      value: "۱۲ ماه",
      timestamp: new Date(Date.now() - 1800000)
    }
  ];

  // داده‌های تقلبی برای نقشه حرارتی رفتار
  const heatmapData = {
    week: {
      purchases: [
        [12, 8, 15, 22, 28, 35, 42, 38, 45, 52, 48, 44, 38, 32, 28, 24, 18, 15, 12, 8, 6, 4, 3, 2],
        [10, 7, 12, 18, 25, 32, 38, 42, 48, 55, 52, 48, 42, 36, 30, 26, 20, 16, 12, 9, 7, 5, 3, 2],
        [14, 9, 16, 24, 32, 38, 45, 48, 52, 58, 55, 50, 45, 38, 32, 28, 22, 18, 14, 11, 8, 6, 4, 3],
        [16, 11, 18, 26, 35, 42, 48, 52, 58, 65, 62, 56, 50, 42, 36, 30, 24, 20, 16, 12, 9, 7, 5, 3],
        [18, 12, 20, 28, 38, 45, 52, 58, 65, 72, 68, 62, 55, 48, 40, 34, 28, 22, 18, 14, 11, 8, 6, 4],
        [8, 5, 10, 15, 20, 25, 30, 35, 40, 45, 42, 38, 32, 28, 22, 18, 14, 12, 8, 6, 4, 3, 2, 1],
        [6, 4, 8, 12, 16, 20, 24, 28, 32, 36, 34, 30, 26, 22, 18, 14, 10, 8, 6, 4, 3, 2, 1, 1]
      ],
      visits: [
        [45, 32, 58, 78, 95, 125, 148, 165, 185, 205, 195, 175, 155, 135, 115, 95, 75, 58, 42, 35, 28, 22, 18, 15],
        [42, 28, 52, 72, 88, 118, 142, 158, 178, 198, 188, 168, 148, 128, 108, 88, 68, 52, 38, 32, 25, 20, 16, 12],
        [48, 35, 62, 82, 98, 128, 152, 168, 188, 208, 198, 178, 158, 138, 118, 98, 78, 62, 45, 38, 30, 24, 20, 16],
        [52, 38, 68, 88, 105, 135, 158, 175, 195, 215, 205, 185, 165, 145, 125, 105, 85, 68, 50, 42, 35, 28, 22, 18],
        [55, 42, 72, 92, 112, 142, 165, 182, 202, 222, 212, 192, 172, 152, 132, 112, 92, 72, 55, 45, 38, 30, 25, 20],
        [35, 25, 45, 62, 78, 98, 118, 135, 152, 168, 158, 142, 125, 108, 88, 72, 55, 42, 32, 25, 20, 16, 12, 10],
        [28, 20, 38, 52, 68, 85, 102, 118, 135, 148, 142, 128, 112, 95, 78, 62, 48, 35, 28, 22, 18, 14, 10, 8]
      ],
      engagement: [
        [25, 18, 32, 45, 58, 72, 85, 95, 108, 125, 118, 105, 92, 78, 65, 52, 42, 32, 25, 20, 16, 12, 10, 8],
        [22, 15, 28, 42, 52, 68, 82, 92, 105, 118, 112, 98, 85, 72, 58, 48, 38, 28, 22, 18, 14, 10, 8, 6],
        [28, 20, 35, 48, 62, 75, 88, 98, 112, 128, 122, 108, 95, 82, 68, 55, 45, 35, 28, 22, 18, 14, 12, 8],
        [32, 22, 38, 52, 68, 82, 95, 105, 118, 135, 128, 115, 102, 88, 75, 62, 50, 38, 32, 25, 20, 16, 12, 10],
        [35, 25, 42, 58, 72, 88, 102, 112, 125, 142, 135, 122, 108, 95, 82, 68, 55, 42, 35, 28, 22, 18, 15, 12],
        [20, 14, 25, 35, 48, 62, 75, 85, 98, 112, 105, 95, 82, 68, 55, 45, 35, 25, 20, 16, 12, 10, 8, 6],
        [16, 12, 22, 32, 42, 55, 68, 78, 88, 102, 95, 85, 75, 62, 50, 38, 28, 22, 16, 12, 10, 8, 6, 4]
      ],
      support: [
        [8, 5, 12, 18, 25, 32, 38, 42, 48, 55, 52, 48, 42, 36, 30, 25, 20, 15, 12, 8, 6, 4, 3, 2],
        [6, 4, 10, 15, 22, 28, 35, 38, 45, 52, 48, 45, 38, 32, 28, 22, 18, 12, 10, 6, 5, 3, 2, 1],
        [10, 7, 14, 20, 28, 35, 42, 45, 52, 58, 55, 52, 45, 38, 32, 28, 22, 18, 14, 10, 8, 5, 4, 2],
        [12, 8, 16, 22, 32, 38, 45, 48, 55, 62, 58, 55, 48, 42, 35, 30, 25, 20, 16, 12, 9, 6, 5, 3],
        [14, 10, 18, 25, 35, 42, 48, 52, 58, 65, 62, 58, 52, 45, 38, 32, 28, 22, 18, 14, 10, 8, 6, 4],
        [5, 3, 8, 12, 18, 22, 28, 32, 38, 42, 38, 35, 30, 25, 20, 16, 12, 8, 6, 4, 3, 2, 1, 1],
        [4, 2, 6, 10, 15, 18, 22, 25, 30, 35, 32, 28, 25, 20, 16, 12, 8, 6, 4, 3, 2, 1, 1, 0]
      ]
    },
    month: {
      purchases: [
        [45, 32, 58, 78, 95, 125, 148, 165, 185, 205, 195, 175, 155, 135, 115, 95, 75, 58, 42, 35, 28, 22, 18, 15],
        [42, 28, 52, 72, 88, 118, 142, 158, 178, 198, 188, 168, 148, 128, 108, 88, 68, 52, 38, 32, 25, 20, 16, 12],
        [48, 35, 62, 82, 98, 128, 152, 168, 188, 208, 198, 178, 158, 138, 118, 98, 78, 62, 45, 38, 30, 24, 20, 16],
        [52, 38, 68, 88, 105, 135, 158, 175, 195, 215, 205, 185, 165, 145, 125, 105, 85, 68, 50, 42, 35, 28, 22, 18],
        [55, 42, 72, 92, 112, 142, 165, 182, 202, 222, 212, 192, 172, 152, 132, 112, 92, 72, 55, 45, 38, 30, 25, 20],
        [35, 25, 45, 62, 78, 98, 118, 135, 152, 168, 158, 142, 125, 108, 88, 72, 55, 42, 32, 25, 20, 16, 12, 10],
        [28, 20, 38, 52, 68, 85, 102, 118, 135, 148, 142, 128, 112, 95, 78, 62, 48, 35, 28, 22, 18, 14, 10, 8]
      ],
      visits: [
        [125, 88, 158, 218, 275, 345, 408, 465, 525, 585, 555, 495, 435, 375, 315, 255, 195, 158, 118, 95, 78, 62, 48, 35],
        [118, 82, 148, 208, 258, 328, 388, 448, 508, 568, 538, 478, 418, 358, 298, 238, 178, 148, 108, 88, 68, 52, 42, 32],
        [138, 95, 178, 238, 288, 368, 428, 488, 548, 608, 578, 518, 458, 398, 338, 278, 218, 178, 128, 108, 85, 68, 55, 42],
        [148, 105, 188, 258, 315, 395, 458, 515, 575, 635, 605, 545, 485, 425, 365, 305, 245, 188, 138, 118, 95, 75, 62, 48],
        [158, 115, 198, 278, 335, 415, 478, 535, 595, 655, 625, 565, 505, 445, 385, 325, 265, 198, 148, 125, 102, 82, 68, 55],
        [95, 68, 125, 178, 228, 288, 348, 395, 445, 488, 458, 408, 358, 308, 248, 198, 148, 118, 88, 68, 55, 42, 32, 25],
        [78, 55, 105, 148, 188, 238, 288, 335, 375, 408, 388, 348, 308, 268, 218, 168, 128, 95, 78, 62, 48, 35, 28, 22]
      ],
      engagement: [
        [85, 62, 112, 158, 198, 248, 288, 325, 365, 405, 385, 345, 305, 265, 225, 185, 145, 112, 85, 68, 55, 42, 35, 28],
        [78, 55, 102, 148, 185, 235, 275, 312, 352, 392, 372, 332, 292, 252, 212, 172, 132, 102, 78, 62, 48, 35, 28, 22],
        [95, 68, 125, 175, 218, 268, 308, 345, 385, 425, 405, 365, 325, 285, 245, 205, 165, 125, 95, 78, 62, 48, 38, 32],
        [105, 75, 135, 188, 235, 285, 325, 365, 405, 445, 425, 385, 345, 305, 265, 225, 185, 135, 105, 85, 68, 55, 42, 35],
        [115, 82, 148, 205, 255, 305, 348, 385, 425, 465, 445, 405, 365, 325, 285, 245, 205, 148, 115, 95, 75, 62, 48, 38],
        [68, 48, 85, 125, 158, 198, 238, 275, 315, 348, 328, 295, 262, 228, 188, 148, 115, 85, 68, 52, 42, 32, 25, 20],
        [55, 38, 72, 105, 135, 168, 202, 235, 268, 295, 275, 248, 222, 195, 162, 125, 95, 72, 55, 42, 32, 25, 20, 16]
      ],
      support: [
        [28, 20, 38, 55, 72, 92, 112, 128, 148, 168, 158, 142, 125, 108, 88, 72, 55, 42, 32, 25, 20, 16, 12, 8],
        [25, 18, 32, 48, 65, 82, 102, 118, 135, 152, 142, 128, 112, 95, 78, 62, 48, 35, 28, 22, 16, 12, 10, 6],
        [32, 22, 42, 58, 78, 98, 118, 135, 155, 172, 162, 148, 132, 115, 95, 78, 62, 45, 35, 28, 22, 18, 14, 10],
        [38, 25, 48, 68, 88, 108, 128, 148, 168, 185, 175, 162, 145, 128, 108, 88, 68, 52, 38, 32, 25, 20, 16, 12],
        [42, 28, 55, 75, 98, 118, 138, 158, 178, 195, 185, 172, 155, 138, 118, 95, 75, 58, 42, 35, 28, 22, 18, 14],
        [22, 15, 28, 42, 58, 72, 88, 105, 122, 135, 125, 115, 102, 88, 72, 55, 42, 28, 22, 16, 12, 10, 8, 5],
        [18, 12, 25, 35, 48, 62, 75, 88, 102, 115, 108, 95, 82, 68, 55, 42, 28, 22, 16, 12, 8, 6, 4, 3]
      ]
    },
    quarter: {
      purchases: [
        [135, 95, 175, 235, 285, 375, 445, 495, 555, 615, 585, 525, 465, 405, 345, 285, 225, 175, 125, 105, 85, 65, 55, 45],
        [125, 85, 155, 215, 265, 355, 425, 475, 535, 595, 565, 505, 445, 385, 325, 265, 205, 155, 115, 95, 75, 60, 48, 35],
        [145, 105, 185, 245, 295, 385, 455, 505, 565, 625, 595, 535, 475, 415, 355, 295, 235, 185, 135, 115, 90, 72, 60, 48],
        [155, 115, 205, 265, 315, 405, 475, 525, 585, 645, 615, 555, 495, 435, 375, 315, 255, 205, 150, 125, 100, 80, 65, 55],
        [165, 125, 215, 285, 335, 425, 495, 545, 605, 665, 635, 575, 515, 455, 395, 335, 275, 215, 165, 135, 110, 88, 72, 60],
        [105, 75, 135, 185, 235, 295, 355, 405, 455, 505, 475, 425, 375, 325, 265, 215, 165, 125, 95, 75, 60, 48, 35, 30],
        [85, 60, 115, 155, 205, 255, 305, 355, 405, 445, 425, 385, 335, 285, 235, 185, 145, 105, 85, 65, 55, 42, 30, 25]
      ],
      visits: [
        [375, 265, 475, 655, 825, 1035, 1225, 1395, 1575, 1755, 1665, 1485, 1305, 1125, 945, 765, 585, 475, 355, 285, 235, 185, 145, 105],
        [355, 245, 445, 625, 775, 985, 1165, 1335, 1525, 1705, 1615, 1435, 1255, 1075, 895, 715, 535, 445, 325, 265, 205, 155, 125, 95],
        [415, 285, 535, 715, 865, 1105, 1285, 1465, 1645, 1825, 1735, 1555, 1375, 1195, 1015, 835, 655, 535, 385, 325, 255, 205, 165, 125],
        [445, 315, 565, 785, 945, 1185, 1375, 1545, 1725, 1905, 1815, 1635, 1455, 1275, 1095, 915, 735, 565, 415, 345, 285, 225, 185, 145],
        [475, 345, 595, 835, 1005, 1245, 1435, 1605, 1785, 1965, 1875, 1695, 1515, 1335, 1155, 975, 795, 595, 445, 375, 305, 245, 205, 165],
        [285, 205, 375, 535, 685, 865, 1055, 1185, 1335, 1465, 1375, 1225, 1075, 925, 745, 595, 445, 355, 265, 205, 165, 125, 95, 75],
        [235, 165, 315, 445, 565, 715, 865, 1005, 1125, 1225, 1165, 1045, 925, 805, 655, 505, 385, 285, 235, 185, 145, 105, 85, 65]
      ],
      engagement: [
        [255, 185, 335, 475, 595, 745, 865, 975, 1095, 1215, 1155, 1035, 915, 795, 675, 555, 435, 335, 255, 205, 165, 125, 105, 85],
        [235, 165, 305, 445, 555, 705, 825, 935, 1055, 1175, 1115, 995, 875, 755, 635, 515, 395, 305, 235, 185, 145, 105, 85, 65],
        [285, 205, 375, 525, 655, 805, 925, 1035, 1155, 1275, 1215, 1095, 975, 855, 735, 615, 495, 375, 285, 235, 185, 145, 115, 95],
        [315, 225, 405, 565, 705, 855, 975, 1095, 1215, 1335, 1275, 1155, 1035, 915, 795, 675, 555, 405, 315, 255, 205, 165, 125, 105],
        [345, 245, 445, 615, 755, 905, 1045, 1155, 1275, 1395, 1335, 1215, 1095, 975, 855, 735, 615, 445, 345, 285, 225, 185, 145, 115],
        [205, 145, 255, 375, 475, 595, 715, 825, 945, 1045, 985, 885, 785, 685, 565, 445, 345, 255, 205, 155, 125, 95, 75, 60],
        [165, 115, 215, 315, 405, 505, 605, 705, 805, 885, 825, 745, 665, 585, 485, 375, 285, 215, 165, 125, 95, 75, 60, 45]
      ],
      support: [
        [85, 60, 115, 165, 215, 275, 335, 385, 445, 505, 475, 425, 375, 325, 265, 215, 165, 125, 95, 75, 60, 48, 35, 25],
        [75, 55, 95, 145, 195, 245, 305, 355, 405, 455, 425, 385, 335, 285, 235, 185, 145, 105, 85, 65, 48, 35, 30, 18],
        [95, 65, 125, 175, 235, 295, 355, 405, 465, 515, 485, 445, 395, 345, 285, 235, 185, 135, 105, 85, 65, 55, 42, 30],
        [115, 80, 145, 205, 265, 325, 385, 445, 505, 555, 525, 485, 435, 385, 325, 265, 205, 155, 115, 95, 75, 60, 48, 35],
        [125, 90, 165, 225, 285, 345, 405, 475, 535, 585, 555, 515, 465, 415, 355, 295, 225, 175, 125, 105, 85, 65, 55, 42],
        [65, 45, 85, 125, 175, 215, 265, 315, 365, 405, 375, 345, 305, 265, 215, 165, 125, 85, 65, 48, 35, 30, 22, 15],
        [55, 35, 72, 105, 145, 185, 225, 265, 305, 345, 325, 285, 245, 205, 165, 125, 85, 65, 48, 35, 25, 18, 12, 10]
      ]
    }
  };

  // داده‌های تقلبی برای تحلیل پیش‌بینی
  const predictiveData = {
    churn: {
      accuracy: 87.5,
      lastUpdated: "۲ ساعت پیش",
      riskLevels: [
        { risk: "بالا", count: 245 },
        { risk: "متوسط", count: 680 },
        { risk: "پایین", count: 3420 }
      ],
      highRiskCustomers: [
        {
          id: 1,
          name: "احمد محمدی",
          lastPurchase: "۴۵ روز پیش",
          churnProbability: 89
        },
        {
          id: 2,
          name: "فاطمه احمدی",
          lastPurchase: "۳۸ روز پیش",
          churnProbability: 84
        },
        {
          id: 3,
          name: "علی رضایی",
          lastPurchase: "۵۲ روز پیش",
          churnProbability: 91
        },
        {
          id: 4,
          name: "زهرا کریمی",
          lastPurchase: "۴۱ روز پیش",
          churnProbability: 76
        }
      ],
      trendData: [
        { month: "ژانویه", actual: 3.2, predicted: 3.5 },
        { month: "فوریه", actual: 2.8, predicted: 3.1 },
        { month: "مارس", actual: 3.5, predicted: 3.3 },
        { month: "آوریل", actual: 2.9, predicted: 2.8 },
        { month: "مه", actual: 3.1, predicted: 3.2 },
        { month: "ژوئن", actual: 2.7, predicted: 2.9 }
      ]
    },
    ltv: {
      accuracy: 82.3,
      lastUpdated: "۱ ساعت پیش",
      distribution: [
        { range: "۰-۵۰۰K", customers: 1250 },
        { range: "۵۰۰K-۱M", customers: 2100 },
        { range: "۱M-۲M", customers: 1800 },
        { range: "۲M-۵M", customers: 950 },
        { range: "۵M+", customers: 320 }
      ],
      topCustomers: [
        {
          id: 1,
          name: "شرکت پلاستیک آریا",
          currentValue: "۱۲,۵۰۰,۰۰۰ IRR",
          predictedLTV: "۲۸,۵۰۰,۰۰۰ IRR"
        },
        {
          id: 2,
          name: "صنایع بسته‌بندی پارس",
          currentValue: "۹,۸۰۰,۰۰۰ IRR",
          predictedLTV: "۲۲,۳۰۰,۰۰۰ IRR"
        },
        {
          id: 3,
          name: "گروه تولیدی کیمیا",
          currentValue: "۸,۲۰۰,۰۰۰ IRR",
          predictedLTV: "۱۹,۷۰۰,۰۰۰ IRR"
        }
      ]
    },
    purchase: {
      accuracy: 79.8,
      lastUpdated: "۳ ساعت پیش",
      probabilityData: [
        { timeframe: "۷ روز", probability: 23 },
        { timeframe: "۱۴ روز", probability: 41 },
        { timeframe: "۳۰ روز", probability: 67 },
        { timeframe: "۶۰ روز", probability: 84 },
        { timeframe: "۹۰ روز", probability: 92 }
      ],
      likelyBuyers: [
        {
          id: 1,
          name: "مریم صادقی",
          lastPurchase: "۱۲ روز پیش",
          probability: 78,
          timeframe: "۷ روز"
        },
        {
          id: 2,
          name: "حسن علوی",
          lastPurchase: "۱۸ روز پیش",
          probability: 65,
          timeframe: "۱۴ روز"
        },
        {
          id: 3,
          name: "نرگس حسینی",
          lastPurchase: "۸ روز پیش",
          probability: 82,
          timeframe: "۵ روز"
        }
      ]
    },
    segment: {
      accuracy: 85.1,
      lastUpdated: "۴ ساعت پیش",
      migrationData: [
        { month: "ژانویه", premium: 320, standard: 1250, basic: 2100, atrisk: 450 },
        { month: "فوریه", premium: 340, standard: 1280, basic: 2050, atrisk: 420 },
        { month: "مارس", premium: 365, standard: 1320, basic: 1980, atrisk: 385 },
        { month: "آوریل", premium: 385, standard: 1350, basic: 1920, atrisk: 365 },
        { month: "مه", premium: 410, standard: 1380, basic: 1850, atrisk: 340 },
        { month: "ژوئن", premium: 435, standard: 1420, basic: 1780, atrisk: 315 }
      ],
      upgradeOpportunities: [
        {
          id: 1,
          name: "رضا محمودی",
          currentSegment: "استاندارد",
          targetSegment: "ویژه",
          probability: 73
        },
        {
          id: 2,
          name: "سارا احمدی",
          currentSegment: "پایه",
          targetSegment: "استاندارد",
          probability: 68
        },
        {
          id: 3,
          name: "محمد کاظمی",
          currentSegment: "استاندارد",
          targetSegment: "ویژه",
          probability: 81
        }
      ]
    }
  };

  // داده‌های تقلبی برای تحلیل گروهی
  const cohortData = {
    monthly: {
      retention: {
        periods: ["ماه ۰", "ماه ۱", "ماه ۲", "ماه ۳", "ماه ۴", "ماه ۵", "ماه ۶"],
        cohorts: [
          { name: "ژانویه ۲۰۲۴", size: 2450 },
          { name: "فوریه ۲۰۲۴", size: 2180 },
          { name: "مارس ۲۰۲۴", size: 2650 },
          { name: "آوریل ۲۰۲۴", size: 2320 },
          { name: "مه ۲۰۲۴", size: 2580 },
          { name: "ژوئن ۲۰۲۴", size: 2750 }
        ],
        data: [
          [100, 68, 45, 32, 28, 25, 22],
          [100, 72, 48, 35, 31, 27, null],
          [100, 75, 52, 38, 34, null, null],
          [100, 70, 47, 33, null, null, null],
          [100, 73, 49, null, null, null, null],
          [100, 76, null, null, null, null, null]
        ]
      },
      revenue: {
        periods: ["ماه ۰", "ماه ۱", "ماه ۲", "ماه ۳", "ماه ۴", "ماه ۵", "ماه ۶"],
        cohorts: [
          { name: "ژانویه ۲۰۲۴", size: 2450 },
          { name: "فوریه ۲۰۲۴", size: 2180 },
          { name: "مارس ۲۰۲۴", size: 2650 },
          { name: "آوریل ۲۰۲۴", size: 2320 },
          { name: "مه ۲۰۲۴", size: 2580 },
          { name: "ژوئن ۲۰۲۴", size: 2750 }
        ],
        data: [
          [850000, 1200000, 980000, 750000, 680000, 620000, 580000],
          [920000, 1350000, 1100000, 850000, 780000, 720000, null],
          [1100000, 1580000, 1280000, 980000, 890000, null, null],
          [980000, 1420000, 1150000, 880000, null, null, null],
          [1050000, 1480000, 1200000, null, null, null, null],
          [1180000, 1650000, null, null, null, null, null]
        ]
      },
      orders: {
        periods: ["ماه ۰", "ماه ۱", "ماه ۲", "ماه ۳", "ماه ۴", "ماه ۵", "ماه ۶"],
        cohorts: [
          { name: "ژانویه ۲۰۲۴", size: 2450 },
          { name: "فوریه ۲۰۲۴", size: 2180 },
          { name: "مارس ۲۰۲۴", size: 2650 },
          { name: "آوریل ۲۰۲۴", size: 2320 },
          { name: "مه ۲۰۲۴", size: 2580 },
          { name: "ژوئن ۲۰۲۴", size: 2750 }
        ],
        data: [
          [1.2, 1.8, 1.5, 1.2, 1.1, 1.0, 0.9],
          [1.3, 1.9, 1.6, 1.3, 1.2, 1.1, null],
          [1.5, 2.2, 1.8, 1.4, 1.3, null, null],
          [1.4, 2.0, 1.7, 1.3, null, null, null],
          [1.4, 2.1, 1.7, null, null, null, null],
          [1.6, 2.3, null, null, null, null, null]
        ]
      }
    },
    weekly: {
      retention: {
        periods: ["هفته ۰", "هفته ۱", "هفته ۲", "هفته ۳", "هفته ۴", "هفته ۵", "هفته ۶"],
        cohorts: [
          { name: "هفته ۱", size: 580 },
          { name: "هفته ۲", size: 620 },
          { name: "هفته ۳", size: 650 },
          { name: "هفته ۴", size: 590 },
          { name: "هفته ۵", size: 680 },
          { name: "هفته ۶", size: 720 }
        ],
        data: [
          [100, 85, 72, 58, 48, 42, 38],
          [100, 88, 75, 62, 52, 45, null],
          [100, 90, 78, 65, 55, null, null],
          [100, 87, 74, 60, null, null, null],
          [100, 89, 76, null, null, null, null],
          [100, 91, null, null, null, null, null]
        ]
      },
      revenue: {
        periods: ["هفته ۰", "هفته ۱", "هفته ۲", "هفته ۳", "هفته ۴", "هفته ۵", "هفته ۶"],
        cohorts: [
          { name: "هفته ۱", size: 580 },
          { name: "هفته ۲", size: 620 },
          { name: "هفته ۳", size: 650 },
          { name: "هفته ۴", size: 590 },
          { name: "هفته ۵", size: 680 },
          { name: "هفته ۶", size: 720 }
        ],
        data: [
          [180000, 250000, 220000, 180000, 160000, 145000, 135000],
          [195000, 275000, 240000, 195000, 175000, 160000, null],
          [220000, 310000, 270000, 220000, 200000, null, null],
          [205000, 290000, 250000, 205000, null, null, null],
          [225000, 315000, 275000, null, null, null, null],
          [240000, 335000, null, null, null, null, null]
        ]
      },
      orders: {
        periods: ["هفته ۰", "هفته ۱", "هفته ۲", "هفته ۳", "هفته ۴", "هفته ۵", "هفته ۶"],
        cohorts: [
          { name: "هفته ۱", size: 580 },
          { name: "هفته ۲", size: 620 },
          { name: "هفته ۳", size: 650 },
          { name: "هفته ۴", size: 590 },
          { name: "هفته ۵", size: 680 },
          { name: "هفته ۶", size: 720 }
        ],
        data: [
          [0.8, 1.2, 1.0, 0.8, 0.7, 0.6, 0.6],
          [0.9, 1.3, 1.1, 0.9, 0.8, 0.7, null],
          [1.0, 1.5, 1.2, 1.0, 0.9, null, null],
          [0.9, 1.4, 1.1, 0.9, null, null, null],
          [1.0, 1.4, 1.2, null, null, null, null],
          [1.1, 1.6, null, null, null, null, null]
        ]
      }
    }
  };

  const segments = [
    { key: 'همه', label: 'همه بخش‌ها' },
    { key: 'premium', label: 'ویژه' },
    { key: 'standard', label: 'استاندارد' },
    { key: 'basic', label: 'پایه' },
    { key: 'atrisk', label: 'در معرض خطر' }
  ];

  const lifecycleStages = [
    { key: 'همه', label: 'همه مراحل' },
    { key: 'new', label: 'جدید' },
    { key: 'active', label: 'فعال' },
    { key: 'returning', label: 'بازگشتی' },
    { key: 'dormant', label: 'خاموش' }
  ];

  const acquisitionChannels = [
    { key: 'همه', label: 'همه کانال‌ها' },
    { key: 'organic', label: 'جستجوی ارگانیک' },
    { key: 'paid', label: 'تبلیغات پولی' },
    { key: 'social', label: 'شبکه‌های اجتماعی' },
    { key: 'referral', label: 'ارجاع' },
    { key: 'direct', label: 'مستقیم' }
  ];

  const timeframes = [
    { key: '7d', label: '۷ روز' },
    { key: '30d', label: '۳۰ روز' },
    { key: '90d', label: '۹۰ روز' },
    { key: '1y', label: '۱ سال' }
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdated(new Date());
    }, 20 * 60 * 1000); // 20 دقیقه

    return () => clearInterval(interval);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    // شبیه‌سازی فراخوانی API
    await new Promise(resolve => setTimeout(resolve, 2000));
    setLastUpdated(new Date());
    setRefreshing(false);
  };

  const formatLastUpdate = (date) => {
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return `${Math.floor(diff / 3600)}h ago`;
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-16">
        <div className="max-w-full mx-auto px-8 py-8">
          {/* سربرگ صفحه */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8 space-y-4 lg:space-y-0">
            <div className="flex items-center space-x-4 rtl:space-x-reverse">
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-accent rounded-lg flex items-center justify-center">
                <Icon name="Users" size={24} color="#FFFFFF" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-text-primary font-heading">هاب هوش مشتری</h1>
                <p className="text-text-secondary">تحلیل جامع مشتری و بینش‌های رفتاری</p>
              </div>
            </div>

            <div className="flex items-center space-x-4 rtl:space-x-reverse">
              <div className="text-sm text-text-muted">
                آخرین به‌روزرسانی: {formatLastUpdate(lastUpdated)}
              </div>
              <Button
                variant="ghost"
                onClick={handleRefresh}
                disabled={refreshing}
                iconName={refreshing ? "Loader2" : "RefreshCw"}
                className={refreshing ? "animate-spin" : ""}
              >
                {refreshing ? "در حال به‌روزرسانی..." : "به‌روزرسانی"}
              </Button>
            </div>
          </div>

          {/* کنترل‌های سراسری */}
          <div className="grid grid-cols-1 lg:grid-cols-16 gap-6 mb-8">
            <div className="lg:col-span-16">
              <div className="card p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                  {/* انتخابگر بخش مشتری */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">بخش مشتری</label>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Icon name="Users" size={16} color="#A0AEC0" />
                      <select
                        value={selectedSegment}
                        onChange={(e) => setSelectedSegment(e.target.value)}
                        className="flex-1 bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        {segments.map(segment => (
                          <option key={segment.key} value={segment.key}>{segment.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* فیلتر مرحله چرخه حیات */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">مرحله چرخه حیات</label>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Icon name="RotateCcw" size={16} color="#A0AEC0" />
                      <select
                        value={selectedLifecycleStage}
                        onChange={(e) => setSelectedLifecycleStage(e.target.value)}
                        className="flex-1 bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        {lifecycleStages.map(stage => (
                          <option key={stage.key} value={stage.key}>{stage.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* تعویض کانال جذب */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">کانال جذب</label>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Icon name="Globe" size={16} color="#A0AEC0" />
                      <select
                        value={selectedAcquisitionChannel}
                        onChange={(e) => setSelectedAcquisitionChannel(e.target.value)}
                        className="flex-1 bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        {acquisitionChannels.map(channel => (
                          <option key={channel.key} value={channel.key}>{channel.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* انتخابگر بازه زمانی */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">بازه زمانی</label>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Icon name="Calendar" size={16} color="#A0AEC0" />
                      <select
                        value={selectedTimeframe}
                        onChange={(e) => setSelectedTimeframe(e.target.value)}
                        className="flex-1 bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                      >
                        {timeframes.map(timeframe => (
                          <option key={timeframe.key} value={timeframe.key}>{timeframe.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* جستجو */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">جستجوی مشتریان</label>
                    <div className="relative">
                      <Icon name="Search" size={16} color="#A0AEC0" className="absolute left-3 top-1/2 transform -translate-y-1/2" />
                      <Input
                        type="search"
                        placeholder="جستجوی مشتریان..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* بخش معیارهای اصلی */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
            {customerMetrics.map((metric, index) => (
              <CustomerMetricsCard key={index} {...metric} />
            ))}
          </div>

          {/* شبکه محتوای اصلی */}
          <div className="grid grid-cols-1 lg:grid-cols-16 gap-6 mb-8">
            {/* جریان سفر مشتری - ۱۰ ستون */}
            <div className="lg:col-span-10">
              <CustomerJourneyFlow journeyData={journeyData} />
            </div>

            {/* پنل سمت راست - ۶ ستون */}
            <div className="lg:col-span-6 space-y-6">
              {/* نمودار بخش‌بندی مشتری */}
              <CustomerSegmentChart data={segmentData} />
              
              {/* فید فعالیت مشتری */}
              <CustomerActivityFeed activities={recentActivities} />
            </div>
          </div>

          {/* نقشه حرارتی رفتار مشتری */}
          <div className="mb-8">
            <CustomerBehaviorHeatmap heatmapData={heatmapData} />
          </div>

          {/* شبکه تحلیل پیشرفته */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* تحلیل پیش‌بینی */}
            <PredictiveAnalytics predictiveData={predictiveData} />
            
            {/* تحلیل گروهی */}
            <CohortAnalysis cohortData={cohortData} />
          </div>
        </div>
      </main>
    </div>
  );
};

export default CustomerIntelligenceHub;

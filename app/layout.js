import { Cairo } from 'next/font/google';import './globals.css';import { FeedbackProvider } from '@/components/FeedbackProvider';
const cairo=Cairo({subsets:['arabic','latin'],variable:'--font-cairo',display:'swap'});
export const metadata={title:'محمد سيد | إدارة الحجوزات',description:'إدارة حجوزات وأوردرات التصوير لدى محمد سيد'};
export default function RootLayout({children}){return <html lang="ar" dir="rtl"><body className={cairo.variable}><FeedbackProvider>{children}</FeedbackProvider></body></html>;}

'use client'

import Link from 'next/link'

export default function CartReturnPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-16 bg-white text-black text-center">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold mb-4">Спасибо! Проверяем оплату…</h1>
        <p className="text-gray-600 mb-6">
          Пожалуйста, не закрывайте страницу и дождитесь подтверждения. Обработка может занять до нескольких минут.
          После подтверждения оплаты вебхук обновит ваш заказ.
        </p>
        <Link href="/" className="inline-block px-6 py-3 border border-black hover:bg-black hover:text-white transition-colors">
          На главную
        </Link>
      </div>
    </div>
  )
}



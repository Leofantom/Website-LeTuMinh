<template>
  <div class="pg-layout">
    <header class="pg-header">
      <strong>Mini CMS · Playground</strong>
      <nav>
        <RouterLink to="/admin/pages">Quản trị trang</RouterLink>
        <RouterLink to="/p/trang-chu">Xem trang chủ (public)</RouterLink>
      </nav>
    </header>
    <main class="pg-main"><RouterView /></main>
  </div>
</template>

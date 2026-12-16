<script setup lang="ts">
const { siteName, repoUrl } = useRuntimeConfig().public
const issuesUrl = `${repoUrl}/issues`

const section = 'grid gap-6 border-b border-line py-12 lg:grid-cols-12'
const heading = 'display text-2xl lg:col-span-4'
const number =
  'mb-3 block font-mono text-xs font-normal tracking-normal text-yolk'
const body = 'max-w-2xl space-y-4 leading-relaxed text-shell/85 lg:col-span-8'
const list =
  "space-y-4 [&>li]:relative [&>li]:pl-6 [&>li]:before:absolute [&>li]:before:left-0 [&>li]:before:text-faint [&>li]:before:content-['—']"

const { t } = useI18n()
usePageSeo(() => ({
  title: t('about.title'),
  description: t('about.seo.description', { siteName }),
}))
</script>

<template>
  <article class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('about.eyebrow')" :title="$t('about.title')">
      <template #lead>
        <p>{{ $t('about.lead', { siteName }) }}</p>
      </template>
    </PageHeader>

    <section aria-labelledby="rights-title" :class="section">
      <h2 id="rights-title" :class="heading">
        <span :class="number">01</span>
        {{ $t('about.rights.title') }}
      </h2>
      <div :class="body">
        <p>{{ $t('about.rights.intro', { siteName }) }}</p>
        <ul :class="list">
          <li>ONE PIECE © Eiichiro Oda / Shueisha, Toei Animation.</li>
          <li>ONE PIECE CARD GAME © Bandai.</li>
          <i18n-t keypath="about.rights.content" tag="li" scope="global">
            <template #link>
              <a
                href="https://en.onepiece-cardgame.com/cardlist/"
                target="_blank"
                rel="noopener noreferrer"
                class="link text-shell"
                >{{ $t('about.rights.contentLink') }}</a
              >
            </template>
          </i18n-t>
          <i18n-t keypath="about.rights.takedown" tag="li" scope="global">
            <template #link>
              <a
                :href="issuesUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="link text-shell"
                >{{ $t('about.rights.takedownLink') }}</a
              >
            </template>
          </i18n-t>
        </ul>
      </div>
    </section>

    <section aria-labelledby="terms-title" :class="section">
      <h2 id="terms-title" :class="heading">
        <span :class="number">02</span>
        {{ $t('about.terms.title') }}
      </h2>
      <div :class="body">
        <ul :class="list">
          <i18n-t keypath="about.terms.free" tag="li" scope="global">
            <template #link>
              <NuxtLink to="/api-docs" class="link text-shell">{{
                $t('about.terms.freeLink')
              }}</NuxtLink>
            </template>
          </i18n-t>
          <li>{{ $t('about.terms.abuse') }}</li>
          <li>{{ $t('about.terms.asIs') }}</li>
          <li>{{ $t('about.terms.credit', { siteName }) }}</li>
        </ul>
      </div>
    </section>

    <section aria-labelledby="privacy-title" :class="section">
      <h2 id="privacy-title" :class="heading">
        <span :class="number">03</span>
        {{ $t('about.privacy.title') }}
      </h2>
      <div :class="body">
        <ul :class="list">
          <li>{{ $t('about.privacy.noTracking') }}</li>
          <li>{{ $t('about.privacy.statistics') }}</li>
          <li>{{ $t('about.privacy.rateLimit') }}</li>
          <i18n-t keypath="about.privacy.logs" tag="li" scope="global">
            <template #cloudflare>
              <a
                href="https://www.cloudflare.com/privacypolicy/"
                target="_blank"
                rel="noopener noreferrer"
                class="link text-shell"
                >Cloudflare</a
              >
            </template>
            <template #ovh>
              <a
                href="https://www.ovhcloud.com/en/terms-and-conditions/privacy-policy/"
                target="_blank"
                rel="noopener noreferrer"
                class="link text-shell"
                >OVHcloud</a
              >
            </template>
          </i18n-t>
        </ul>
      </div>
    </section>

    <section aria-labelledby="source-title" :class="section">
      <h2 id="source-title" :class="heading">
        <span :class="number">04</span>
        {{ $t('about.source.title') }}
      </h2>
      <div :class="body">
        <i18n-t keypath="about.source.text" tag="p" scope="global">
          <template #siteName>{{ siteName }}</template>
          <template #link>
            <a
              :href="repoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="link text-shell"
              >GitHub</a
            >
          </template>
        </i18n-t>
      </div>
    </section>

    <section aria-labelledby="legal-title" :class="section">
      <h2 id="legal-title" :class="heading">
        <span :class="number">05</span>
        {{ $t('about.legal.title') }}
      </h2>
      <div :class="body">
        <ul :class="list">
          <li>{{ $t('about.legal.publisher') }}</li>
          <i18n-t keypath="about.legal.contact" tag="li" scope="global">
            <template #link>
              <a
                :href="issuesUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="link text-shell"
                >{{ $t('about.legal.contactLink') }}</a
              >
            </template>
          </i18n-t>
          <li>{{ $t('about.legal.host') }}</li>
        </ul>
      </div>
    </section>
  </article>
</template>

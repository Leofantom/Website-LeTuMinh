/** Mini Product CMS injection tokens. Always use `@Inject(TOKEN)` — core does not rely on emitDecoratorMetadata. */
export const CMS_OPTIONS = Symbol.for('mini-cms:options')
export const CMS_PRISMA = Symbol.for('mini-cms:prisma')
export const CMS_AUTH = Symbol.for('mini-cms:auth')
export const CMS_STORAGE = Symbol.for('mini-cms:storage')
export const CMS_CACHE = Symbol.for('mini-cms:cache')
export const CMS_IMAGE_PROCESSOR = Symbol.for('mini-cms:image-processor')

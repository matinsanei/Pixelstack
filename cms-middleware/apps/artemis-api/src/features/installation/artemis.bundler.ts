import { rollup } from 'rollup';
import { babel } from '@rollup/plugin-babel';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import replace from '@rollup/plugin-replace';
import virtual from '@rollup/plugin-virtual';
import { TransformOptions } from './transformation-pipeline';

const logger = {
    info: (...args: any[]) => console.log('[Bundler INFO]', ...args),
    error: (...args: any[]) => console.error('[Bundler ERROR]', ...args),
};

export async function bundleArtemisPlugin(componentCode: string, componentId: string): Promise<string> {
  const entrypoint = `entry.tsx`;
  try {
    const bundle = await rollup({
      input: entrypoint,
      plugins: [
        // 1. فایل مجازی رو در حافظه میسازه (همیشه اول)
        virtual({ [entrypoint]: componentCode }),
        
        // 2. کد TSX/JSX رو به JS خالص تبدیل میکنه
        // این باید *قبل* از resolve اجرا بشه!
        babel({
          presets: [
            '@babel/preset-typescript',
            ['@babel/preset-react', { runtime: 'automatic' }],
          ],
          extensions: ['.js', '.jsx', '.ts', '.tsx'],
          babelHelpers: 'bundled',
          exclude: /node_modules/,
        }),
        
        // 3. حالا که کد JS داریم، وابستگی‌ها رو از node_modules پیدا میکنه
        nodeResolve({ 
          browser: true, 
          preferBuiltins: false,
          extensions: ['.js', '.jsx', '.ts', '.tsx'] 
        }),

        // 4. ماژول‌های CommonJS رو به ES تبدیل میکنه
        commonjs(),
        
        // 5. متغیرهای محیطی رو جایگزین میکنه
        replace({
          preventAssignment: true,
          'process.env.NODE_ENV': JSON.stringify('production'),
        }),
      ],
      external: ['react', 'react-dom'],
    });

    const { output } = await bundle.generate({
      format: 'iife',
      globals: {
        'react': 'React',
        'react-dom': 'ReactDOM',
      },
      name: '__ARTEMIS_ENTRY__',
      exports: 'default',
    });

    const bundledCode = output[0].code;
    
    const factoryCode = bundledCode
      .replace(/^var\s+__ARTEMIS_ENTRY__\s*=\s*/, '')
      .replace(/\(React,\s*ReactDOM\);\s*$/, '');

    logger.info({ componentId, length: factoryCode.length }, 'Plugin bundled successfully! The curse is broken.');
    return factoryCode;

  } catch (err: any) {
    let errorMessage = err.message;
    if (err.frame) {
      errorMessage += `\n${err.frame}`;
    }
    logger.error({ err, componentId }, 'Critical Rollup bundling failed');
    throw new Error(`Rollup Bundler Error for ${componentId}: ${errorMessage}\nFull Error: ${JSON.stringify(err)}`);
  }
}

// این تابع رو هم برای کامل بودن میذارم
export async function transformComponent(options: TransformOptions): Promise<string> {
  return bundleArtemisPlugin(options.componentCode, options.componentId);
}

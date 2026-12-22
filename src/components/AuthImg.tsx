import { useEffect, useState, type ImgHTMLAttributes } from 'react'

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src: string
  /** Review passphrase. Sent as a Bearer header, which a plain img tag cannot do, so the image is fetched as a blob. */
  passphrase: string
}

/** An image behind the moderator passphrase (the /media/preview/ path). Renders nothing until the bytes arrive. */
export default function AuthImg({ src, passphrase, alt = '', ...rest }: Props) {
  const [loaded, setLoaded] = useState<{ src: string; url: string } | null>(null)

  useEffect(() => {
    let objectUrl: string | null = null
    let cancelled = false
    fetch(src, { headers: { Authorization: `Bearer ${passphrase}` } })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setLoaded({ src, url: objectUrl })
      })
      .catch(() => {})
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [src, passphrase])

  if (loaded?.src !== src) return <div aria-hidden className={rest.className} />
  return <img src={loaded.url} alt={alt} {...rest} />
}

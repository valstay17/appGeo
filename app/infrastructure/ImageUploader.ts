export async function uploadImageToCloudinary(uri: string): Promise<string> {
  const data = new FormData();
  data.append('file', {
    uri,
    type: 'image/jpeg',
    name: 'photo.jpg'
  } as any);
  data.append('upload_preset', 'ml_default');
  const res = await fetch('https://api.cloudinary.com/v1_1/dot8nmj6m/image/upload', {
    method: 'POST',
    body: data
  });
  const result = await res.json();
  return result.secure_url;
}

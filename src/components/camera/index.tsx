import { useCallback, useRef, useState } from 'react';
import Webcam from 'react-webcam';

export default function Camera(): React.ReactNode {
	const webcamRef = useRef(null);
	const [imgSrc, setImgSrc] = useState(null);

	const capture = useCallback(() => {
		const imageSrc = webcamRef.current.getScreenshot();
		setImgSrc(imageSrc);
	}, []);

	return (
		<div className="container">
			{imgSrc ? <img src={imgSrc} alt="webcam" /> : <Webcam height={300} width={300} ref={webcamRef} />}
			<div className="btn-container">
				<button type="button" onClick={capture}>
					Capture photo
				</button>
			</div>
		</div>
	);
}

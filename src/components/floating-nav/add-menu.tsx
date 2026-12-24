'use client';
import { IconButton, PlusCircledIcon } from '@kad-products/sofrito';
import { useState } from 'react';
import Camera from '../camera';

export default function AddMenu(): React.ReactNode {
	const [menuOpen, setMenuOpen] = useState(false);
	const toggleMenu = (): void => setMenuOpen(!menuOpen);
	return (
		<>
			<IconButton radius="full" onClick={toggleMenu}>
				<PlusCircledIcon />
			</IconButton>
			{menuOpen && (
				<div className="floating-nav-add-modal">
					<ul>
						<li>
							<a href="foo">Foo</a>
						</li>
					</ul>
					<Camera />
				</div>
			)}
		</>
	);
}
